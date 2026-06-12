const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const Razorpay = require("razorpay");
const pool = require("../db");
const auth = require("../middleware/auth");
const adminAuth = require("../middleware/adminAuth");

const router = express.Router();

// Ensure uploads directory exists relative to backend/
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error("Only images (jpeg, jpg, png, webp) and pdf are allowed"));
  }
});

// Get all transactions (admin)
router.get("/admin/transactions", adminAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        t.*,
        u.full_name AS user_name,
        u.email AS user_email,
        p.plan_name
      FROM transactions t
      LEFT JOIN users u ON t.user_id = u.id
      LEFT JOIN premium_plans p ON t.plan_id = p.id
      ORDER BY t.created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching transactions:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Approve manual payment (admin)
router.put("/admin/transactions/:id/approve", adminAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const txResult = await pool.query("SELECT * FROM transactions WHERE id = $1", [id]);
    if (txResult.rows.length === 0) {
      return res.status(404).json({ error: "Transaction not found" });
    }
    const tx = txResult.rows[0];
    if (tx.status !== 'pending') {
      return res.status(400).json({ error: "Transaction is not pending" });
    }

    // Update transaction status
    await pool.query(
      "UPDATE transactions SET status = 'approved', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [id]
    );

    // Get the plan details
    const planResult = await pool.query("SELECT * FROM premium_plans WHERE id = $1", [tx.plan_id]);
    if (planResult.rows.length > 0) {
      const plan = planResult.rows[0];

      // Get the user details
      const userResult = await pool.query("SELECT plan, plan_expires_at, full_name, email FROM users WHERE id = $1", [tx.user_id]);
      const user = userResult.rows[0];

      // Check if user has an existing subscription record
      const existingSub = await pool.query("SELECT id FROM user_subscriptions WHERE user_id = $1 LIMIT 1", [tx.user_id]);
      const hasPreviousSub = existingSub.rows.length > 0;

      // A payment is a renewal if the user has a previous history record of type purchase, user_renewal, or manual_renewal
      const historyCheck = await pool.query(
        `SELECT COUNT(*)
         FROM subscription_renewals
         WHERE user_id = $1
           AND renewal_type IN ('purchase', 'user_renewal', 'manual_renewal')`,
        [tx.user_id]
      );
      const isRenewal = parseInt(historyCheck.rows[0].count, 10) > 0;

      // Check if user's current plan is active and not expired
      const isCurrentlyActive = user && user.plan === 'premium' && user.plan_expires_at && new Date(user.plan_expires_at) > new Date();

      let expiryDate;
      let oldExpiry = null;
      if (isCurrentlyActive && plan.duration_days > 0) {
        // Active renewal: extend from current expiry
        oldExpiry = new Date(user.plan_expires_at);
        expiryDate = new Date(oldExpiry.getTime() + plan.duration_days * 24 * 60 * 60 * 1000);
      } else {
        // Expired reactivation / first purchase: start from today
        oldExpiry = (user && user.plan_expires_at) ? new Date(user.plan_expires_at) : null;
        expiryDate = plan.duration_days > 0
          ? new Date(Date.now() + plan.duration_days * 24 * 60 * 60 * 1000)
          : null;
      }

      // Upgrade the user
      await pool.query(
        "UPDATE users SET plan = $1, plan_expires_at = $2 WHERE id = $3",
        [plan.plan_code.toLowerCase(), expiryDate, tx.user_id]
      );

      // Create or update subscription record
      let subId;
      if (hasPreviousSub) {
        subId = existingSub.rows[0].id;
        await pool.query(
          `UPDATE user_subscriptions 
           SET plan_id = $1, start_date = CURRENT_TIMESTAMP, expiry_date = $2, status = 'active'
           WHERE id = $3`,
          [tx.plan_id, expiryDate, subId]
        );
      } else {
        const subResult = await pool.query(
          `INSERT INTO user_subscriptions (user_id, plan_id, start_date, expiry_date, status)
           VALUES ($1, $2, CURRENT_TIMESTAMP, $3, 'active') RETURNING id`,
          [tx.user_id, tx.plan_id, expiryDate]
        );
        subId = subResult.rows[0].id;
      }

      // Create subscription/renewal log record
      await pool.query(
        `INSERT INTO subscription_renewals
         (subscription_id, user_id, transaction_id, amount, payment_method, renewal_type, old_expiry, new_expiry, extended_by_admin_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [subId, tx.user_id, tx.id, tx.amount, tx.payment_method, isRenewal ? 'manual_renewal' : 'purchase', oldExpiry, expiryDate, req.user.id]
      );

      // Send renewal/upgrade success email
      try {
        if (user) {
          const { sendEmail } = require("../mailer");
          await sendEmail({
            templateName: isRenewal ? "Premium Renewed Successfully" : "Premium Purchased Successfully",
            recipientEmail: user.email,
            variables: {
              name: user.full_name,
              new_expiry: expiryDate ? expiryDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Unlimited",
              amount: parseFloat(tx.amount).toFixed(0)
            }
          });
        }
      } catch (emailErr) {
        console.error("Error sending email:", emailErr.message);
      }
    }

    res.json({ message: "Payment approved and user upgraded successfully" });
  } catch (error) {
    console.error("Error approving transaction:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Reject manual payment (admin)
router.put("/admin/transactions/:id/reject", adminAuth, async (req, res) => {
  const { id } = req.params;
  const { admin_note } = req.body;
  try {
    const result = await pool.query(
      "UPDATE transactions SET status = 'rejected', admin_note = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND status = 'pending' RETURNING *",
      [admin_note || 'Payment rejected by admin', id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Transaction not found or not pending" });
    }
    res.json({ message: "Payment rejected", transaction: result.rows[0] });
  } catch (error) {
    console.error("Error rejecting transaction:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get payment configuration (admin)
router.get("/admin/payment-config", adminAuth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM payment_config LIMIT 1");
    const config = result.rows[0] || {};
    // Mask razorpay secret
    if (config.razorpay_secret) {
      config.razorpay_secret_masked = "********";
    }
    res.json(config);
  } catch (error) {
    console.error("Error fetching payment config:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Update payment configuration (admin)
router.put("/admin/payment-config", adminAuth, async (req, res) => {
  const {
    razorpay_enabled, razorpay_key_id, razorpay_secret,
    manual_enabled, upi_id, upi_qr_url,
    bank_name, account_holder, account_number, ifsc,
    manual_instructions
  } = req.body;

  try {
    // Get existing config to preserve masked fields
    const currentRes = await pool.query("SELECT razorpay_secret FROM payment_config LIMIT 1");
    const current = currentRes.rows[0] || {};
    const finalSecret = (razorpay_secret === "********" || !razorpay_secret) ? current.razorpay_secret : razorpay_secret;

    const result = await pool.query(
      `UPDATE payment_config SET
        razorpay_enabled = $1, razorpay_key_id = $2, razorpay_secret = $3,
        manual_enabled = $4, upi_id = $5, upi_qr_url = $6,
        bank_name = $7, account_holder = $8, account_number = $9, ifsc = $10,
        manual_instructions = $11, updated_at = CURRENT_TIMESTAMP
       WHERE id = (SELECT id FROM payment_config LIMIT 1)
       RETURNING *`,
      [
        razorpay_enabled || false, razorpay_key_id, finalSecret,
        manual_enabled || false, upi_id, upi_qr_url,
        bank_name, account_holder, account_number, ifsc,
        manual_instructions
      ]
    );
    res.json({ message: "Payment configuration updated", config: result.rows[0] });
  } catch (error) {
    console.error("Error updating payment config:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Route to handle receipt upload (supports both users and admins)
router.post("/upload", (req, res, next) => {
  const token = req.headers.authorization;
  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }
  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    if (verified.role === "admin") {
      req.user = verified;
      return next();
    }
  } catch (e) {
    // Check user auth if admin verification fails
  }
  auth(req, res, next);
}, (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    const fileUrl = `http://localhost:5000/uploads/${req.file.filename}`;
    res.json({ url: fileUrl });
  });
});

// Public payment configuration (for checkout page)
router.get("/payment-config", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        razorpay_enabled,
        razorpay_key_id,
        manual_enabled,
        upi_id,
        upi_qr_url,
        bank_name,
        account_holder,
        account_number,
        ifsc,
        manual_instructions
       FROM payment_config
       LIMIT 1`
    );
    res.json(result.rows[0] || {});
  } catch (error) {
    console.error("Error fetching public payment configuration:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Razorpay Order Creation
router.post("/payments/razorpay/order", auth, async (req, res) => {
  const { planId } = req.body;
  if (!planId) {
    return res.status(400).json({ error: "Plan ID is required" });
  }

  try {
    // 1. Fetch payment config for Razorpay credentials
    const configResult = await pool.query("SELECT * FROM payment_config LIMIT 1");
    const config = configResult.rows[0];
    if (!config || !config.razorpay_enabled || !config.razorpay_key_id || !config.razorpay_secret) {
      return res.status(400).json({ error: "Razorpay payments are currently disabled or not configured." });
    }

    // 2. Fetch plan details
    const planResult = await pool.query("SELECT * FROM premium_plans WHERE id = $1 AND status = 'active'", [planId]);
    const plan = planResult.rows[0];
    if (!plan) {
      return res.status(404).json({ error: "Plan not found" });
    }

    // 3. Initialize Razorpay
    const razorpay = new Razorpay({
      key_id: config.razorpay_key_id,
      key_secret: config.razorpay_secret,
    });

    const orderAmount = Math.round(parseFloat(plan.price) * 100); // Amount in paise
    const orderOptions = {
      amount: orderAmount,
      currency: "INR",
      receipt: `rcpt_user_${req.user.id}_plan_${planId}_${Date.now()}`,
    };

    const order = await razorpay.orders.create(orderOptions);

    // 4. Create a pending transaction record
    await pool.query(
      `INSERT INTO transactions
       (user_id, plan_id, amount, payment_method, payment_reference, status)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [req.user.id, planId, plan.price, "razorpay", order.id, "pending"]
    );

    res.json({
      keyId: config.razorpay_key_id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      planName: plan.plan_name,
    });
  } catch (error) {
    console.error("Error creating Razorpay order:", error.message);
    res.status(500).json({ error: error.message || "Failed to initiate transaction" });
  }
});

// Razorpay Verification and Upgrade
router.post("/payments/razorpay/verify", auth, async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: "All signature parameters are required." });
  }

  try {
    // 1. Fetch Razorpay secret
    const configResult = await pool.query("SELECT razorpay_secret FROM payment_config LIMIT 1");
    const secret = configResult.rows[0]?.razorpay_secret;
    if (!secret) {
      return res.status(500).json({ error: "Payment configuration secret missing." });
    }

    // 2. Generate and verify signature
    const shasum = crypto.createHmac("sha256", secret);
    shasum.update(razorpay_order_id + "|" + razorpay_payment_id);
    const digest = shasum.digest("hex");

    if (digest !== razorpay_signature) {
      // Mark transaction as failed
      await pool.query(
        "UPDATE transactions SET status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE payment_reference = $1",
        [razorpay_order_id]
      );
      return res.status(400).json({ error: "Transaction signature verification failed." });
    }

    // 3. Mark transaction as approved
    const txResult = await pool.query(
      `UPDATE transactions
       SET status = 'approved', payment_reference = $1, updated_at = CURRENT_TIMESTAMP
       WHERE payment_reference = $2 RETURNING *`,
      [razorpay_payment_id, razorpay_order_id]
    );

    if (txResult.rows.length === 0) {
      return res.status(404).json({ error: "Transaction not found." });
    }

    const tx = txResult.rows[0];

    // 4. Upgrade user plan (renewal-aware)
    const planResult = await pool.query("SELECT * FROM premium_plans WHERE id = $1", [tx.plan_id]);
    if (planResult.rows.length > 0) {
      const plan = planResult.rows[0];

      // Check if user is already premium (this is a renewal)
      const userResult = await pool.query("SELECT plan, plan_expires_at, full_name, email FROM users WHERE id = $1", [tx.user_id]);
      const user = userResult.rows[0];

      // Check if user has an existing subscription record
      const existingSub = await pool.query("SELECT id FROM user_subscriptions WHERE user_id = $1 LIMIT 1", [tx.user_id]);
      const hasPreviousSub = existingSub.rows.length > 0;

      // A payment is a renewal if the user has a previous history record of type purchase, user_renewal, or manual_renewal
      const historyCheck = await pool.query(
        `SELECT COUNT(*)
         FROM subscription_renewals
         WHERE user_id = $1
           AND renewal_type IN ('purchase', 'user_renewal', 'manual_renewal')`,
        [tx.user_id]
      );
      const isRenewal = parseInt(historyCheck.rows[0].count, 10) > 0;

      // Check if user's current plan is active and not expired
      const isCurrentlyActive = user && user.plan === 'premium' && user.plan_expires_at && new Date(user.plan_expires_at) > new Date();

      let expiryDate;
      let oldExpiry = null;
      if (isCurrentlyActive && plan.duration_days > 0) {
        // Active renewal: extend from current expiry
        oldExpiry = new Date(user.plan_expires_at);
        expiryDate = new Date(oldExpiry.getTime() + plan.duration_days * 24 * 60 * 60 * 1000);
      } else {
        // Expired reactivation / first purchase: start from today
        oldExpiry = (user && user.plan_expires_at) ? new Date(user.plan_expires_at) : null;
        expiryDate = plan.duration_days > 0
          ? new Date(Date.now() + plan.duration_days * 24 * 60 * 60 * 1000)
          : null;
      }

      // Update user plan
      await pool.query(
        "UPDATE users SET plan = $1, plan_expires_at = $2 WHERE id = $3",
        [plan.plan_code.toLowerCase(), expiryDate, tx.user_id]
      );

      // Create or update subscription log
      let subId;
      if (hasPreviousSub) {
        subId = existingSub.rows[0].id;
        await pool.query(
          `UPDATE user_subscriptions 
           SET plan_id = $1, start_date = CURRENT_TIMESTAMP, expiry_date = $2, status = 'active'
           WHERE id = $3`,
          [tx.plan_id, expiryDate, subId]
        );
      } else {
        const subResult = await pool.query(
          `INSERT INTO user_subscriptions (user_id, plan_id, start_date, expiry_date, status)
           VALUES ($1, $2, CURRENT_TIMESTAMP, $3, 'active') RETURNING id`,
          [tx.user_id, tx.plan_id, expiryDate]
        );
        subId = subResult.rows[0].id;
      }

      // Create subscription/renewal log record
      await pool.query(
        `INSERT INTO subscription_renewals
         (subscription_id, user_id, transaction_id, amount, payment_method, renewal_type, old_expiry, new_expiry)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [subId, tx.user_id, tx.id, tx.amount, 'razorpay', isRenewal ? 'user_renewal' : 'purchase', oldExpiry, expiryDate]
      );

      // Send renewal/upgrade success email
      try {
        if (user) {
          const { sendEmail } = require("../mailer");
          await sendEmail({
            templateName: isRenewal ? "Premium Renewed Successfully" : "Premium Purchased Successfully",
            recipientEmail: user.email,
            variables: {
              name: user.full_name,
              new_expiry: expiryDate ? expiryDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Unlimited",
              amount: parseFloat(tx.amount).toFixed(0)
            }
          });
        }
      } catch (emailErr) {
        console.error("Error sending email:", emailErr.message);
      }
    }

    res.json({ message: "Payment verified and account upgraded successfully!" });
  } catch (error) {
    console.error("Error verifying payment:", error.message);
    res.status(500).json({ error: "Verification server error." });
  }
});

// Manual Payment Submission
router.post("/payments/manual", auth, async (req, res) => {
  const { planId, paymentMethod, paymentReference, proofUrl } = req.body;

  if (!planId || !paymentMethod || !paymentReference || !proofUrl) {
    return res.status(400).json({ error: "All fields (planId, paymentMethod, paymentReference, proofUrl) are required." });
  }

  if (paymentMethod !== "upi" && paymentMethod !== "bank_transfer") {
    return res.status(400).json({ error: "Invalid payment method for manual verification." });
  }

  try {
    // 1. Check if plan exists and is active
    const planResult = await pool.query("SELECT * FROM premium_plans WHERE id = $1 AND status = 'active'", [planId]);
    const plan = planResult.rows[0];
    if (!plan) {
      return res.status(404).json({ error: "Plan not found" });
    }

    // 2. Insert pending transaction
    await pool.query(
      `INSERT INTO transactions
       (user_id, plan_id, amount, payment_method, payment_reference, proof_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')`,
      [req.user.id, planId, plan.price, paymentMethod, paymentReference, proofUrl]
    );

    res.json({ message: "Payment request submitted successfully! Your account will be upgraded once approved by admin." });
  } catch (error) {
    console.error("Error submitting manual payment:", error.message);
    res.status(500).json({ error: "Failed to submit payment verification request." });
  }
});

module.exports = router;
