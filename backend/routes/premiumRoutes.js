const express = require("express");
const pool = require("../db");
const auth = require("../middleware/auth");
const adminAuth = require("../middleware/adminAuth");

const router = express.Router();

// Get all premium plans (admin)
router.get("/admin/plans", adminAuth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM premium_plans ORDER BY price ASC");
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching plans:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Update a premium plan (admin)
router.put("/admin/plans/:id", adminAuth, async (req, res) => {
  const { id } = req.params;
  const { plan_name, price, duration_days, url_limit, features, status, price_label } = req.body;

  try {
    const result = await pool.query(
      `UPDATE premium_plans
       SET plan_name = $1, price = $2, duration_days = $3, url_limit = $4, features = $5, status = $6, price_label = $7
       WHERE id = $8 RETURNING *`,
      [plan_name, price, duration_days, url_limit, JSON.stringify(features || []), status || 'active', price_label || '', id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Plan not found" });
    }
    res.json({ message: "Plan updated successfully", plan: result.rows[0] });
  } catch (error) {
    console.error("Error updating plan:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Grant manual premium access to user (admin)
router.put("/admin/users/:id/grant-premium", adminAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    await pool.query("UPDATE users SET plan = 'premium', plan_expires_at = NULL WHERE id = $1", [id]);
    
    // Also create or update premium subscription record if plan exists
    const planResult = await pool.query("SELECT id FROM premium_plans WHERE plan_code = 'PREMIUM' LIMIT 1");
    if (planResult.rows.length > 0) {
      const existingSub = await pool.query("SELECT id FROM user_subscriptions WHERE user_id = $1 LIMIT 1", [id]);
      const hasPreviousSub = existingSub.rows.length > 0;
      let subId;
      if (hasPreviousSub) {
        subId = existingSub.rows[0].id;
        await pool.query(
          "UPDATE user_subscriptions SET plan_id = $1, start_date = CURRENT_TIMESTAMP, expiry_date = NULL, status = 'active' WHERE id = $2",
          [planResult.rows[0].id, subId]
        );
      } else {
        const subResult = await pool.query(
          `INSERT INTO user_subscriptions (user_id, plan_id, start_date, expiry_date, status)
           VALUES ($1, $2, CURRENT_TIMESTAMP, NULL, 'active') RETURNING id`,
          [id, planResult.rows[0].id]
        );
        subId = subResult.rows[0].id;
      }

      // Create subscription/renewal log record for admin grant
      await pool.query(
        `INSERT INTO subscription_renewals
         (subscription_id, user_id, amount, payment_method, renewal_type, old_expiry, new_expiry, extended_by_admin_id)
         VALUES ($1, $2, 0, 'admin_grant', $3, NULL, NULL, $4)`,
        [subId, id, hasPreviousSub ? 'admin_extension' : 'admin_grant', req.user.id]
      );
    }
    
    res.json({ message: "Premium plan granted successfully" });
  } catch (error) {
    console.error("Error granting premium:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Revoke premium access from user (admin)
router.put("/admin/users/:id/revoke-premium", adminAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    await pool.query("UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = $1", [id]);
    
    // Deactivate subscriptions
    await pool.query(
      "UPDATE user_subscriptions SET status = 'cancelled' WHERE user_id = $1 AND status = 'active'",
      [id]
    );

    res.json({ message: "Premium plan revoked successfully" });
  } catch (error) {
    console.error("Error revoking premium:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get current user usage info (with dynamic plan limits)
router.get("/user/usage", auth, async (req, res) => {
  try {
    const countResult = await pool.query("SELECT COUNT(*) FROM urls WHERE user_id = $1", [req.user.id]);
    const count = parseInt(countResult.rows[0].count, 10);

    // Get user's plan info
    const userResult = await pool.query("SELECT plan, plan_expires_at FROM users WHERE id = $1", [req.user.id]);
    const userPlan = userResult.rows[0]?.plan || 'free';
    const planExpiry = userResult.rows[0]?.plan_expires_at;

    // Check if premium has expired
    let activePlan = userPlan;
    if (userPlan === 'premium' && planExpiry && new Date(planExpiry) < new Date()) {
      activePlan = 'free';
      await pool.query("UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = $1", [req.user.id]);
    }

    const planResult = await pool.query("SELECT url_limit, plan_name, plan_code FROM premium_plans WHERE LOWER(plan_code) = $1 AND status = 'active'", [activePlan.toLowerCase()]);
    const urlLimit = planResult.rows.length > 0 ? planResult.rows[0].url_limit : 10;
    const planName = planResult.rows.length > 0 ? planResult.rows[0].plan_name : 'Free';

    const subCheck = await pool.query(
      "SELECT id FROM user_subscriptions WHERE user_id = $1 ORDER BY expiry_date DESC LIMIT 1",
      [req.user.id]
    );
    const hasPreviousSub = subCheck.rows.length > 0;

    res.json({
      url_limit_used: count,
      url_limit: urlLimit,
      plan: activePlan,
      plan_name: planName,
      plan_expires_at: activePlan === 'premium' ? planExpiry : null,
      has_previous_subscription: hasPreviousSub
    });
  } catch (error) {
    console.error("Error fetching user usage:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get current user's plan info
router.get("/user/plan", auth, async (req, res) => {
  try {
    const userResult = await pool.query(
      "SELECT plan, plan_expires_at FROM users WHERE id = $1",
      [req.user.id]
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    let userPlan = userResult.rows[0].plan || 'free';
    const planExpiry = userResult.rows[0].plan_expires_at;

    // Auto-expire premium if past expiry
    if (userPlan === 'premium' && planExpiry && new Date(planExpiry) < new Date()) {
      userPlan = 'free';
      await pool.query("UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = $1", [req.user.id]);
    }

    const subCheck = await pool.query(
      "SELECT id, expiry_date FROM user_subscriptions WHERE user_id = $1 ORDER BY expiry_date DESC LIMIT 1",
      [req.user.id]
    );
    const hasPreviousSub = subCheck.rows.length > 0;
    const lastExpiryDate = hasPreviousSub ? subCheck.rows[0].expiry_date : null;

    const planResult = await pool.query(
      "SELECT * FROM premium_plans WHERE LOWER(plan_code) = $1 AND status = 'active'",
      [userPlan.toLowerCase()]
    );
    const plan = planResult.rows[0] || { plan_name: 'Free', url_limit: 10, features: [] };

    res.json({
      plan: userPlan,
      plan_name: plan.plan_name,
      url_limit: plan.url_limit,
      features: plan.features || [],
      plan_expires_at: userPlan === 'premium' ? planExpiry : null,
      has_previous_subscription: hasPreviousSub,
      last_expiry_date: lastExpiryDate
    });
  } catch (error) {
    console.error("Error fetching user plan:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get active plans (public, for upgrade page)
router.get("/plans", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, plan_code, plan_name, price, price_label, duration_days, url_limit, features FROM premium_plans WHERE status = 'active' ORDER BY price ASC"
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching plans:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get all subscriptions (admin) — joins with user, plan, and transaction data
router.get("/admin/subscriptions", adminAuth, async (req, res) => {
  try {
    const subscriptionsResult = await pool.query(`
      SELECT
        s.id,
        u.id AS user_id,
        s.plan_id,
        s.start_date,
        s.expiry_date,
        s.status,
        s.created_at,
        u.full_name AS user_name,
        u.email AS user_email,
        u.plan AS current_plan,
        p.plan_name,
        p.plan_code,
        p.price,
        (
          SELECT t.payment_method FROM transactions t
          WHERE t.user_id = u.id AND t.plan_id = s.plan_id
          AND t.status IN ('approved', 'completed')
          ORDER BY t.created_at DESC LIMIT 1
        ) AS payment_method,
        (
          SELECT t.amount FROM transactions t
          WHERE t.user_id = u.id AND t.plan_id = s.plan_id
          AND t.status IN ('approved', 'completed')
          ORDER BY t.created_at DESC LIMIT 1
        ) AS amount_paid
      FROM user_subscriptions s
      INNER JOIN users u ON s.user_id = u.id AND (u.is_deleted = FALSE OR u.is_deleted IS NULL)
      LEFT JOIN premium_plans p ON s.plan_id = p.id
      ORDER BY s.created_at DESC, u.created_at DESC
    `);

    // Fetch stats via direct DB queries in parallel
    const [
      activePremiumRes,
      expiredRes,
      revokedRes,
      totalRevenueRes,
      thisMonthRevenueRes,
      renewalsThisMonthRes
    ] = await Promise.all([
      pool.query(`
        SELECT COUNT(*)::int FROM user_subscriptions s
        INNER JOIN users u ON s.user_id = u.id AND (u.is_deleted = FALSE OR u.is_deleted IS NULL)
        WHERE s.status = 'active' AND (s.expiry_date IS NULL OR s.expiry_date > CURRENT_TIMESTAMP)
      `),
      pool.query(`
        SELECT COUNT(*)::int FROM user_subscriptions s
        INNER JOIN users u ON s.user_id = u.id AND (u.is_deleted = FALSE OR u.is_deleted IS NULL)
        WHERE s.status = 'expired' OR (s.status = 'active' AND s.expiry_date IS NOT NULL AND s.expiry_date <= CURRENT_TIMESTAMP)
      `),
      pool.query(`
        SELECT COUNT(*)::int FROM user_subscriptions s
        INNER JOIN users u ON s.user_id = u.id AND (u.is_deleted = FALSE OR u.is_deleted IS NULL)
        WHERE s.status = 'cancelled'
      `),
      pool.query(`
        SELECT COALESCE(SUM(amount), 0.00)::float as total FROM transactions
        WHERE status IN ('approved', 'completed') AND amount > 0
      `),
      pool.query(`
        SELECT COALESCE(SUM(amount), 0.00)::float as total FROM transactions
        WHERE status IN ('approved', 'completed') AND amount > 0 AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)
      `),
      pool.query(`
        SELECT COUNT(*)::int FROM subscription_renewals
        WHERE DATE_TRUNC('month', renewed_on) = DATE_TRUNC('month', CURRENT_DATE)
          AND renewal_type IN ('user_renewal', 'manual_renewal', 'admin_extension')
      `)
    ]);

    res.json({
      subscriptions: subscriptionsResult.rows,
      stats: {
        activePremium: activePremiumRes.rows[0].count,
        expired: expiredRes.rows[0].count,
        revoked: revokedRes.rows[0].count,
        totalRevenue: totalRevenueRes.rows[0].total,
        thisMonthRevenue: thisMonthRevenueRes.rows[0].total,
        renewalsThisMonth: renewalsThisMonthRes.rows[0].count
      }
    });
  } catch (error) {
    console.error("Error fetching subscriptions:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Extend subscription expiry (admin)
router.put("/admin/subscriptions/:id/extend", adminAuth, async (req, res) => {
  const { id } = req.params;
  const { days } = req.body;

  if (!days || days <= 0) {
    return res.status(400).json({ error: "Number of days must be a positive integer" });
  }

  try {
    const subResult = await pool.query("SELECT * FROM user_subscriptions WHERE id = $1", [id]);
    if (subResult.rows.length === 0) {
      return res.status(404).json({ error: "Subscription not found" });
    }

    const sub = subResult.rows[0];
    const oldExpiry = sub.expiry_date;

    // If expired, extend from today; otherwise extend from current expiry
    const baseDate = sub.expiry_date && new Date(sub.expiry_date) > new Date()
      ? new Date(sub.expiry_date)
      : new Date();
    const newExpiry = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);

    // Update subscription
    await pool.query(
      "UPDATE user_subscriptions SET expiry_date = $1, status = 'active' WHERE id = $2",
      [newExpiry, id]
    );

    // Update user plan and expiry
    await pool.query(
      "UPDATE users SET plan = 'premium', plan_expires_at = $1 WHERE id = $2",
      [newExpiry, sub.user_id]
    );

    // Create renewal record with admin tracking
    await pool.query(
      `INSERT INTO subscription_renewals
       (subscription_id, user_id, amount, payment_method, renewal_type, old_expiry, new_expiry, extended_by_admin_id)
       VALUES ($1, $2, 0, 'admin_grant', 'admin_extension', $3, $4, $5)`,
      [id, sub.user_id, oldExpiry, newExpiry, req.user.id]
    );

    // Send renewal success email
    try {
      const userResult = await pool.query("SELECT full_name, email FROM users WHERE id = $1", [sub.user_id]);
      if (userResult.rows.length > 0) {
        const { sendEmail } = require("../mailer");
        const user = userResult.rows[0];
        await sendEmail({
          templateName: "Premium Renewed Successfully",
          recipientEmail: user.email,
          variables: {
            name: user.full_name,
            new_expiry: newExpiry.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
            amount: "0 (Admin Extension)"
          }
        });
      }
    } catch (emailErr) {
      console.error("Error sending renewal email:", emailErr.message);
    }

    res.json({ message: `Subscription extended by ${days} days`, new_expiry: newExpiry });
  } catch (error) {
    console.error("Error extending subscription:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Revoke subscription (admin)
router.put("/admin/subscriptions/:id/revoke", adminAuth, async (req, res) => {
  const { id } = req.params;

  try {
    const subResult = await pool.query("SELECT * FROM user_subscriptions WHERE id = $1", [id]);
    if (subResult.rows.length === 0) {
      return res.status(404).json({ error: "Subscription not found" });
    }

    const sub = subResult.rows[0];

    // Cancel the subscription
    await pool.query(
      "UPDATE user_subscriptions SET status = 'cancelled' WHERE id = $1",
      [id]
    );

    // Downgrade user to free
    await pool.query(
      "UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = $1",
      [sub.user_id]
    );

    res.json({ message: "Subscription revoked and user downgraded to free" });
  } catch (error) {
    console.error("Error revoking subscription:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get renewal history for a subscription (admin)
router.get("/admin/subscriptions/:id/history", adminAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT
        sr.*,
        a.email AS admin_email
       FROM subscription_renewals sr
       LEFT JOIN admins a ON sr.extended_by_admin_id = a.id
       WHERE sr.subscription_id = $1
       ORDER BY sr.renewed_on DESC`,
      [id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching renewal history:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get renewal history for the current user
router.get("/user/renewal-history", auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        sr.id,
        sr.amount,
        sr.payment_method,
        sr.renewal_type,
        sr.old_expiry,
        sr.new_expiry,
        sr.renewed_on
       FROM subscription_renewals sr
       WHERE sr.user_id = $1
       ORDER BY sr.renewed_on DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching user renewal history:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

module.exports = router;
