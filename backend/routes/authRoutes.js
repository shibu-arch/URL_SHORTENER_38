const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const pool = require("../db");
const auth = require("../middleware/auth");
const createSession = require("../utils/createSession");
const { sendEmail } = require("../mailer");

const router = express.Router();

// Signup
router.post("/signup", async (req, res) => {
  const { fullName, email, password, guestUrlIds } = req.body;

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
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store in signup_otps temporarily, updating if same email attempts signup again
    await pool.query(
      `INSERT INTO signup_otps (full_name, email, password, otp, guest_url_ids, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE
       SET full_name = EXCLUDED.full_name,
           password = EXCLUDED.password,
           otp = EXCLUDED.otp,
           guest_url_ids = EXCLUDED.guest_url_ids,
           expires_at = EXCLUDED.expires_at,
           created_at = CURRENT_TIMESTAMP`,
      [fullName, email, hashedPassword, otp, JSON.stringify(guestUrlIds || []), expiresAt]
    );

    // Send OTP Email
    sendEmail({
      templateName: "Signup OTP",
      recipientEmail: email,
      variables: {
        name: fullName,
        otp: otp
      }
    }).catch(err => console.error("Signup OTP email sending failed:", err.message));

    res.json({
      otpRequired: true,
      email: email
    });

  } catch (error) {
    console.error("Signup initialization error:", error);
    res.status(500).json({
      error: "Server Error"
    });
  }
});

// Verify signup OTP and create user
router.post("/verify-signup-otp", async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ error: "Email and OTP are required" });
  }

  try {
    // 1. Fetch unexpired verification record
    const result = await pool.query(
      `SELECT * FROM signup_otps
       WHERE email = $1 AND otp = $2 AND expires_at > $3
       ORDER BY created_at DESC LIMIT 1`,
      [email, otp, new Date()]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification code" });
    }

    const signupData = result.rows[0];

    // Double check email availability again
    const userCheck = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
    if (userCheck.rows.length > 0) {
      return res.status(400).json({ error: "Email already exists" });
    }

    // 2. Insert into users
    const userResult = await pool.query(
      `INSERT INTO users (full_name, email, password)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [signupData.full_name, signupData.email, signupData.password]
    );

    const newUser = userResult.rows[0];

    // 3. Link guest urls if any
    let guestUrlIds = [];
    try {
      if (signupData.guest_url_ids) {
        guestUrlIds = JSON.parse(signupData.guest_url_ids);
      }
    } catch (e) {
      console.error("Error parsing guest_url_ids:", e.message);
    }

    if (guestUrlIds && guestUrlIds.length > 0) {
      await pool.query(
        "UPDATE urls SET user_id = $1 WHERE id = ANY($2)",
        [newUser.id, guestUrlIds]
      );
    }

    // 4. Delete OTP record
    await pool.query("DELETE FROM signup_otps WHERE email = $1", [email]);

    // 5. Send Welcome Email
    sendEmail({
      templateName: "Welcome Email",
      recipientEmail: newUser.email,
      variables: {
        name: newUser.full_name
      }
    }).catch(err => console.error("Welcome email sending failed:", err.message));

    // 6. Generate JWT for instant auto-login
    const token = jwt.sign(
      {
        id: newUser.id,
        email: newUser.email
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d"
      }
    );

    // Create session record
    await createSession(newUser.id, token, req);

    res.status(201).json({
      message: "Account created successfully",
      token,
      user: {
        id: newUser.id,
        full_name: newUser.full_name,
        email: newUser.email
      }
    });

  } catch (error) {
    console.error("Signup verification error:", error);
    res.status(500).json({ error: "Server Error" });
  }
});

// Resend signup OTP
router.post("/resend-signup-otp", async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }

  try {
    const result = await pool.query("SELECT * FROM signup_otps WHERE email = $1", [email]);
    if (result.rows.length === 0) {
      return res.status(400).json({ error: "No pending signup verification found for this email" });
    }
    const signupData = result.rows[0];

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Update OTP in DB
    await pool.query(
      "UPDATE signup_otps SET otp = $1, expires_at = $2, created_at = CURRENT_TIMESTAMP WHERE email = $3",
      [otp, expiresAt, email]
    );

    // Send Email
    sendEmail({
      templateName: "Signup OTP",
      recipientEmail: email,
      variables: {
        name: signupData.full_name,
        otp: otp
      }
    }).catch(err => console.error("Signup OTP resend failed:", err.message));

    res.json({ message: "Verification code resent successfully!" });
  } catch (error) {
    console.error("Signup OTP resend error:", error);
    res.status(500).json({ error: "Server Error" });
  }
});

// Login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        error: "User not found"
      });
    }

    const user = result.rows[0];

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(400).json({
        error: "Invalid password"
      });
    }

    // Check if MFA is enabled for this user
    if (user.mfa_enabled) {
      // Generate secure 6-digit random OTP code
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // Expires in 10 minutes

      // Save OTP to database
      await pool.query(
        "INSERT INTO login_otps (email, otp, expires_at) VALUES ($1, $2, $3)",
        [user.email, otp, expiresAt]
      );

      // Send OTP Email asynchronously
      sendEmail({
        templateName: "Login OTP",
        recipientEmail: user.email,
        variables: {
          name: user.full_name,
          otp: otp
        }
      }).catch((err) => console.error("OTP email dispatch failed:", err.message));

      return res.json({
        otpRequired: true,
        email: user.email
      });
    }

    // MFA disabled — generate JWT directly
    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    // Create session record
    await createSession(user.id, token, req);

    const usageResult = await pool.query("SELECT COUNT(*) FROM urls WHERE user_id = $1", [user.id]);
    const usage = parseInt(usageResult.rows[0].count, 10);

    res.json({
      message: "Login successful",
      token,
      usage
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Server Error"
    });
  }
});

// Verify login OTP
router.post("/verify-login-otp", async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ error: "Email and OTP are required" });
  }

  try {
    // Check for a matching valid unexpired OTP
    const result = await pool.query(
      `SELECT * FROM login_otps
       WHERE email = $1 AND otp = $2 AND expires_at > $3
       ORDER BY created_at DESC LIMIT 1`,
      [email, otp, new Date()]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification code" });
    }

    // Delete active OTPs for safety
    await pool.query("DELETE FROM login_otps WHERE email = $1", [email]);

    // Fetch user details to generate token
    const userResult = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
    if (userResult.rows.length === 0) {
      return res.status(400).json({ error: "User not found" });
    }
    const user = userResult.rows[0];

    // Generate JWT
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d"
      }
    );

    // Create session record
    await createSession(user.id, token, req);

    const usageResult = await pool.query("SELECT COUNT(*) FROM urls WHERE user_id = $1", [user.id]);
    const usage = parseInt(usageResult.rows[0].count, 10);

    res.json({
      message: "Login successful",
      token,
      usage
    });
  } catch (error) {
    console.error("OTP verification error:", error);
    res.status(500).json({ error: "Server Error" });
  }
});

// Resend login OTP
router.post("/resend-login-otp", async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }

  try {
    const userResult = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
    if (userResult.rows.length === 0) {
      return res.status(400).json({ error: "User not found" });
    }
    const user = userResult.rows[0];

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    // Save new OTP
    await pool.query(
      "INSERT INTO login_otps (email, otp, expires_at) VALUES ($1, $2, $3)",
      [email, otp, expiresAt]
    );

    // Send email asynchronously
    sendEmail({
      templateName: "Login OTP",
      recipientEmail: email,
      variables: {
        name: user.full_name,
        otp: otp
      }
    }).catch((err) => console.error("OTP resend email dispatch failed:", err.message));

    res.json({ message: "Verification code resent successfully!" });
  } catch (error) {
    console.error("OTP resend error:", error);
    res.status(500).json({ error: "Server Error" });
  }
});

// Request forgot password link
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }

  try {
    const userResult = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
    if (userResult.rows.length === 0) {
      // Standard message to prevent email enumeration
      return res.json({ message: "If that email address exists in our database, we will send you an email to reset your password shortly." });
    }
    const user = userResult.rows[0];

    // Generate secure token and expiry (1 hour)
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Save/Overwrite reset token
    await pool.query(
      `INSERT INTO password_resets (email, token, expires_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (token) DO UPDATE SET email = EXCLUDED.email, expires_at = EXCLUDED.expires_at`,
      [email, token, expiresAt]
    );

    // Send email using existing template
    const resetLink = `http://localhost:5173/reset-password?token=${token}`;
    
    sendEmail({
      templateName: "Password Reset Email",
      recipientEmail: email,
      variables: {
        name: user.full_name,
        reset_link: resetLink
      }
    }).catch(err => console.error("Forgot password email dispatch failed:", err.message));

    res.json({ message: "If that email address exists in our database, we will send you an email to reset your password shortly." });
  } catch (error) {
    console.error("Forgot password endpoint error:", error);
    res.status(500).json({ error: "Server Error" });
  }
});

// Reset password endpoint
router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) {
    return res.status(400).json({ error: "Token and password are required" });
  }

  try {
    // Find unexpired token
    const result = await pool.query(
      `SELECT * FROM password_resets 
       WHERE token = $1 AND expires_at > $2`,
      [token, new Date()]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired password reset link" });
    }

    const resetRequest = result.rows[0];

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user password
    await pool.query("UPDATE users SET password = $1 WHERE email = $2", [hashedPassword, resetRequest.email]);

    // Delete all reset tokens for this email
    await pool.query("DELETE FROM password_resets WHERE email = $1", [resetRequest.email]);

    res.json({ message: "Password has been reset successfully." });
  } catch (error) {
    console.error("Reset password endpoint error:", error);
    res.status(500).json({ error: "Server Error" });
  }
});

// Logout current session
router.post("/logout", auth, async (req, res) => {
  const token = req.headers.authorization;
  try {
    await pool.query("DELETE FROM user_sessions WHERE token = $1", [token]);
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Error during logout:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

module.exports = router;
