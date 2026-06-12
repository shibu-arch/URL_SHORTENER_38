const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../db");
const adminAuth = require("../middleware/adminAuth");

const router = express.Router();

// Admin Login
router.post("/admin/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      "SELECT * FROM admins WHERE email=$1",
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        error: "Admin not found"
      });
    }

    const admin = result.rows[0];

    const isMatch = await bcrypt.compare(
      password,
      admin.password
    );

    if (!isMatch) {
      return res.status(400).json({
        error: "Invalid password"
      });
    }

    const token = jwt.sign(
      {
        id: admin.id,
        email: admin.email,
        role: "admin"
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d"
      }
    );

    res.json({
      message: "Admin Login Success",
      token
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Server Error"
    });
  }
});

// Admin Analytics API queries
router.get("/admin/analytics", adminAuth, async (req, res) => {
  try {
    const users = await pool.query("SELECT COUNT(*) FROM users WHERE is_deleted = FALSE OR is_deleted IS NULL");
    const urls = await pool.query("SELECT COUNT(*) FROM urls");
    const clicks = await pool.query("SELECT COALESCE(SUM(clicks),0) FROM urls");
    
    const activeUrls = await pool.query(
      "SELECT COUNT(*) FROM urls WHERE expiry = 'No Expiry' OR expiry >= CURRENT_DATE::text"
    );

    const expiredUrls = await pool.query(
      "SELECT COUNT(*) FROM urls WHERE expiry != 'No Expiry' AND expiry < CURRENT_DATE::text"
    );

    // Premium analytics
    const premiumUsers = await pool.query("SELECT COUNT(*) FROM users WHERE plan = 'premium' AND (is_deleted = FALSE OR is_deleted IS NULL)");
    const freeUsers = await pool.query("SELECT COUNT(*) FROM users WHERE (plan = 'free' OR plan IS NULL) AND (is_deleted = FALSE OR is_deleted IS NULL)");

    const revenue = await pool.query(
      "SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE status IN ('completed', 'approved')"
    );

    const pendingPayments = await pool.query("SELECT COUNT(*) FROM transactions WHERE status = 'pending'");
    const recentUsers = await pool.query("SELECT id, full_name, email, created_at FROM users WHERE is_deleted = FALSE OR is_deleted IS NULL ORDER BY created_at DESC LIMIT 5");

    const recentUrls = await pool.query(
      `SELECT
        urls.id,
        urls.original,
        urls.short,
        urls.alias,
        urls.clicks,
        urls.expiry,
        urls.user_id,
        u.full_name AS owner_name,
        u.email AS owner_email
       FROM urls
       LEFT JOIN users u ON urls.user_id = u.id
       ORDER BY
         CASE WHEN urls.id ~ '^[0-9]+$' THEN urls.id::bigint ELSE 0 END DESC,
         urls.id DESC
       LIMIT 5`
    );

    res.json({
      users: users.rows[0].count,
      urls: urls.rows[0].count,
      clicks: clicks.rows[0].coalesce,
      activeUrls: activeUrls.rows[0].count,
      expiredUrls: expiredUrls.rows[0].count,
      premiumUsers: premiumUsers.rows[0].count,
      freeUsers: freeUsers.rows[0].count,
      revenue: revenue.rows[0].total,
      pendingPayments: pendingPayments.rows[0].count,
      recentUsers: recentUsers.rows,
      recentUrls: recentUrls.rows
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Server Error"
    });
  }
});

// Public Stats endpoint for landing page
router.get("/public/stats", async (req, res) => {
  try {
    const users = await pool.query("SELECT COUNT(*) FROM users WHERE is_deleted = FALSE OR is_deleted IS NULL");
    const urls = await pool.query("SELECT COUNT(*) FROM urls");
    const clicks = await pool.query("SELECT COALESCE(SUM(clicks), 0) FROM urls");
    const activeUrls = await pool.query(
      "SELECT COUNT(*) FROM urls WHERE expiry = 'No Expiry' OR expiry >= CURRENT_DATE::text"
    );

    res.json({
      totalUrls: parseInt(urls.rows[0].count, 10),
      totalClicks: parseInt(clicks.rows[0].coalesce, 10),
      activeLinks: parseInt(activeUrls.rows[0].count, 10),
      registeredUsers: parseInt(users.rows[0].count, 10),
    });
  } catch (error) {
    console.error("Error fetching public stats:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin to Get All Users
router.get("/admin/users", adminAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.plan,
        u.plan_expires_at,
        u.created_at,
        COUNT(urls.id) AS url_count
      FROM users u
      LEFT JOIN urls ON urls.user_id = u.id
      WHERE u.is_deleted = FALSE OR u.is_deleted IS NULL
      GROUP BY u.id
      ORDER BY u.id ASC
      `
    );

    res.json(result.rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Server Error"
    });
  }
});

// Admin to Get all URLs
router.get("/admin/urls", adminAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.full_name,
        u.email,
        urls.id,
        urls.original,
        urls.short,
        urls.alias,
        urls.clicks,
        urls.expiry,
        urls.user_id
      FROM urls
      LEFT JOIN users u ON urls.user_id = u.id
      ORDER BY urls.clicks DESC
    `);

    res.json(result.rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Server Error"
    });
  }
});

// Public settings endpoint to get website info (title, description, logo, site_name)
router.get("/settings", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM site_settings LIMIT 1");
    res.json(result.rows[0] || {});
  } catch (error) {
    console.error("Error reading site settings:", error.message);
    res.status(500).json({ error: "Database error reading settings" });
  }
});

// Admin settings endpoint
router.get("/admin/settings", adminAuth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM site_settings LIMIT 1");
    res.json(result.rows[0] || {});
  } catch (error) {
    console.error("Error fetching admin settings:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin update settings endpoint
router.put("/admin/settings", adminAuth, async (req, res) => {
  const { site_name, logo_url, meta_title, meta_description, footer_text, support_email, contact_number, copyright_text } = req.body;
  try {
    const result = await pool.query(
      `UPDATE site_settings
       SET site_name = $1, logo_url = $2, meta_title = $3, meta_description = $4,
           footer_text = $5, support_email = $6, contact_number = $7, copyright_text = $8,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = (SELECT id FROM site_settings LIMIT 1)
       RETURNING *`,
      [site_name, logo_url, meta_title, meta_description, footer_text, support_email, contact_number, copyright_text]
    );
    res.json({ message: "Settings updated successfully", settings: result.rows[0] });
  } catch (error) {
    console.error("Error updating settings:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get SMTP Settings
router.get("/admin/email-settings", adminAuth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM email_settings LIMIT 1");
    const settings = result.rows[0] || {};
    // Mask password and API keys in response for display safety, but keep them editable
    if (settings.smtp_password) {
      settings.smtp_password_masked = "********";
    }
    if (settings.resend_api_key) {
      settings.resend_api_key_masked = "********";
    }
    res.json(settings);
  } catch (error) {
    console.error("Error fetching email settings:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Update SMTP Settings
router.put("/admin/email-settings", adminAuth, async (req, res) => {
  const { provider, smtp_host, smtp_port, smtp_email, smtp_password, from_name, reply_email, resend_api_key, resend_from_email, email_enabled } = req.body;
  try {
    // Get existing settings to keep masked fields if not updated
    const currentRes = await pool.query("SELECT smtp_password, resend_api_key FROM email_settings LIMIT 1");
    const current = currentRes.rows[0] || {};

    const finalPassword = (smtp_password === "********" || !smtp_password) ? current.smtp_password : smtp_password;
    const finalApiKey = (resend_api_key === "********" || !resend_api_key) ? current.resend_api_key : resend_api_key;
    const finalProvider = provider || "SMTP";
    const finalEmailEnabled = email_enabled !== undefined ? (email_enabled === true || email_enabled === "true") : true;

    const updateQuery = `
      UPDATE email_settings
      SET provider = $1,
          smtp_host = $2,
          smtp_port = $3,
          smtp_email = $4,
          smtp_password = $5,
          from_name = $6,
          reply_email = $7,
          resend_api_key = $8,
          resend_from_email = $9,
          email_enabled = $10,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = (SELECT id FROM email_settings LIMIT 1)
      RETURNING *
    `;
    const queryParams = [
      finalProvider,
      smtp_host,
      smtp_port ? parseInt(smtp_port) : null,
      smtp_email,
      finalPassword,
      from_name,
      reply_email,
      finalApiKey,
      resend_from_email,
      finalEmailEnabled
    ];

    const result = await pool.query(updateQuery, queryParams);
    res.json({ message: "Email settings updated successfully", settings: result.rows[0] });
  } catch (error) {
    console.error("Error updating SMTP settings:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Test SMTP Settings endpoint
router.post("/admin/email-settings/test", adminAuth, async (req, res) => {
  const { test_email } = req.body;
  if (!test_email) {
    return res.status(400).json({ error: "Recipient email is required for testing" });
  }

  const { sendEmail } = require("../mailer");
  
  const result = await sendEmail({
    templateName: "Welcome Email", // Use Welcome Email as test template
    recipientEmail: test_email,
    variables: {
      name: "Test Administrator"
    },
    ignoreEmailDisabled: true
  });

  if (result.success) {
    res.json({ message: "Test email sent successfully! Please check your inbox." });
  } else {
    res.status(500).json({ error: `Failed to send test email: ${result.error}` });
  }
});

// Get all email templates
router.get("/admin/email-templates", adminAuth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM email_templates ORDER BY id ASC");
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching templates:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Update email template
router.put("/admin/email-templates/:id", adminAuth, async (req, res) => {
  const { id } = req.params;
  const { template_name, subject, body } = req.body;

  if (!subject || !body) {
    return res.status(400).json({ error: "Subject and Body are required" });
  }

  try {
    const result = await pool.query(
      `UPDATE email_templates
       SET template_name = COALESCE($1, template_name),
           subject = $2,
           body = $3
       WHERE id = $4
       RETURNING *`,
      [template_name, subject, body, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Template not found" });
    }

    res.json({ message: "Template updated successfully", template: result.rows[0] });
  } catch (error) {
    console.error("Error updating template:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get recent emails log
router.get("/admin/email-logs", adminAuth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 100");
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching logs:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin change password endpoint
router.put("/admin/change-password", adminAuth, async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (!currentPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({ error: "All password fields are required" });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: "New passwords do not match" });
  }

  try {
    const result = await pool.query("SELECT * FROM admins WHERE id = $1", [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Admin not found" });
    }

    const admin = result.rows[0];
    const isMatch = await bcrypt.compare(currentPassword, admin.password);
    if (!isMatch) {
      return res.status(400).json({ error: "Incorrect current password" });
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE admins SET password = $1 WHERE id = $2", [hashedNewPassword, req.user.id]);

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    console.error("Error updating admin password:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin endpoint to manually create a user
router.post("/admin/users", adminAuth, async (req, res) => {
  const { fullName, email, password } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({ error: "All fields are required" });
  }

  try {
    const existingUser = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        error: "Email already exists"
      });
    }
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `
      INSERT INTO users
      (full_name, email, password)
      VALUES ($1, $2, $3)
      RETURNING id, full_name, email, created_at
      `,
      [fullName, email, hashedPassword]
    );

    res.status(201).json({
      message: "User created successfully",
      user: result.rows[0]
    });

  } catch (error) {
    console.error("Error creating user:", error.message);
    res.status(500).json({
      error: "Server Error"
    });
  }
});

// Admin endpoint to shorten a new URL
router.post("/admin/urls", adminAuth, async (req, res) => {
  const { original, alias, expiry, userId } = req.body;

  if (!original) {
    return res.status(400).json({ error: "Original URL is required" });
  }

  try {
    let slug = alias ? alias.trim() : "";
    if (slug) {
      const existsResult = await pool.query("SELECT * FROM urls WHERE alias = $1", [slug]);
      if (existsResult.rows.length > 0) {
        return res.status(400).json({ error: "Alias is already taken" });
      }
    } else {
      slug = Math.random().toString(36).substring(2, 7);
    }

    const formattedUrl = original.startsWith("http") 
      ? original 
      : `https://${original}`;

    const generatedShortUrl = `http://localhost:5000/${slug}`;
    const id = Date.now().toString();
    const expiryVal = expiry || "No Expiry";
    const targetUserId = userId ? parseInt(userId, 10) : null;

    const insertResult = await pool.query(
      "INSERT INTO urls (id, original, short, alias, clicks, expiry, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *",
      [id, formattedUrl, generatedShortUrl, slug, 0, expiryVal, targetUserId]
    );

    res.status(201).json({
      message: "URL created successfully",
      url: insertResult.rows[0]
    });
  } catch (error) {
    console.error("Error creating link in database:", error.message);
    res.status(500).json({ error: "Database error creating link" });
  }
});

// Admin update user details
router.put("/admin/users/:id", adminAuth, async (req, res) => {
  const { id } = req.params;
  const { fullName, email } = req.body;

  if (!fullName || !email) {
    return res.status(400).json({ error: "Name and email are required" });
  }

  try {
    const emailCheck = await pool.query("SELECT * FROM users WHERE email = $1 AND id != $2", [email, id]);
    if (emailCheck.rows.length > 0) {
      return res.status(400).json({ error: "Email is already taken by another user" });
    }

    const result = await pool.query(
      "UPDATE users SET full_name = $1, email = $2 WHERE id = $3 RETURNING id, full_name, email",
      [fullName, email, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ message: "User updated successfully", user: result.rows[0] });
  } catch (error) {
    console.error("Error updating user:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin delete user (soft deletes user, cancels subscription, deletes URLs and sessions, preserves transactions/renewals)
router.delete("/admin/users/:id", adminAuth, async (req, res) => {
  const { id } = req.params;

  try {
    const userRes = await pool.query("SELECT email FROM users WHERE id = $1 AND (is_deleted = FALSE OR is_deleted IS NULL)", [id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    const userEmail = userRes.rows[0].email;

    await pool.query("BEGIN");
    // 1. Delete user's URLs (cascades to click_logs)
    await pool.query("DELETE FROM urls WHERE user_id = $1", [id]);
    
    // 2. Mark user's subscriptions as cancelled
    await pool.query("UPDATE user_subscriptions SET status = 'cancelled' WHERE user_id = $1", [id]);
    
    // 3. Delete user sessions, OTPs, and password reset tokens
    await pool.query("DELETE FROM user_sessions WHERE user_id = $1", [id]);
    await pool.query("DELETE FROM login_otps WHERE email = $1", [userEmail]);
    await pool.query("DELETE FROM signup_otps WHERE email = $1", [userEmail]);
    await pool.query("DELETE FROM password_resets WHERE email = $1", [userEmail]);

    // 4. Soft delete user and release their email by suffixing it
    const uniqueSuffix = `.deleted.${Date.now()}`;
    const result = await pool.query(
      `UPDATE users 
       SET is_deleted = TRUE,
           email = SUBSTRING(email FROM 1 FOR 150 - LENGTH($2)) || $2,
           plan = 'free',
           plan_expires_at = NULL
       WHERE id = $1 AND (is_deleted = FALSE OR is_deleted IS NULL)
       RETURNING *`,
      [id, uniqueSuffix]
    );

    await pool.query("COMMIT");

    res.json({ message: "User soft-deleted successfully", user: result.rows[0] });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error deleting user:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin get all URLs created by a specific user
router.get("/admin/users/:id/urls", adminAuth, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      "SELECT * FROM urls WHERE user_id = $1 ORDER BY id DESC",
      [id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching user URLs:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin update URL details
router.put("/admin/urls/:id", adminAuth, async (req, res) => {
  const { id } = req.params;
  const { original, alias, expiry } = req.body;

  if (!original || !alias) {
    return res.status(400).json({ error: "Original URL and Alias are required" });
  }

  try {
    const aliasCheck = await pool.query("SELECT * FROM urls WHERE alias = $1 AND id != $2", [alias, id]);
    if (aliasCheck.rows.length > 0) {
      return res.status(400).json({ error: "Alias/Slug is already in use by another link" });
    }

    const formattedUrl = original.startsWith("http") ? original : `https://${original}`;
    const shortUrl = `http://localhost:5000/${alias}`;

    const result = await pool.query(
      "UPDATE urls SET original = $1, alias = $2, expiry = $3, short = $4 WHERE id = $5 RETURNING *",
      [formattedUrl, alias, expiry || "No Expiry", shortUrl, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "URL not found" });
    }

    res.json({ message: "URL updated successfully", url: result.rows[0] });
  } catch (error) {
    console.error("Error updating URL:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Admin delete URL
router.delete("/admin/urls/:id", adminAuth, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query("DELETE FROM urls WHERE id = $1 RETURNING *", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "URL not found" });
    }
    res.json({ message: "URL deleted successfully" });
  } catch (error) {
    console.error("Error deleting URL:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

module.exports = router;
