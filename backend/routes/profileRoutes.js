const express = require("express");
const bcrypt = require("bcrypt");
const pool = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();

// Get current user profile
router.get("/", auth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, full_name, email, mfa_enabled, created_at FROM users WHERE id = $1",
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching profile:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Update profile name
router.put("/", auth, async (req, res) => {
  const { full_name } = req.body;
  if (!full_name || !full_name.trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  try {
    const result = await pool.query(
      "UPDATE users SET full_name = $1 WHERE id = $2 RETURNING id, full_name, email, mfa_enabled, created_at",
      [full_name.trim(), req.user.id]
    );
    res.json({ message: "Profile updated successfully", user: result.rows[0] });
  } catch (error) {
    console.error("Error updating profile:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Toggle MFA
router.put("/mfa", auth, async (req, res) => {
  const { mfa_enabled } = req.body;
  if (mfa_enabled === undefined) {
    return res.status(400).json({ error: "mfa_enabled is required" });
  }

  try {
    const result = await pool.query(
      "UPDATE users SET mfa_enabled = $1 WHERE id = $2 RETURNING id, full_name, email, mfa_enabled",
      [!!mfa_enabled, req.user.id]
    );
    res.json({
      message: mfa_enabled ? "MFA enabled successfully" : "MFA disabled successfully",
      user: result.rows[0]
    });
  } catch (error) {
    console.error("Error toggling MFA:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Change password
router.put("/password", auth, async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;

  if (!currentPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({ error: "All password fields are required" });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters" });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: "New passwords do not match" });
  }

  try {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: "Incorrect current password" });
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password = $1 WHERE id = $2", [hashedNewPassword, req.user.id]);

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    console.error("Error changing password:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get all sessions for current user
router.get("/sessions", auth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, device, browser, ip_address, last_activity, created_at FROM user_sessions WHERE user_id = $1 ORDER BY last_activity DESC",
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching sessions:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Get current session
router.get("/session/current", auth, async (req, res) => {
  const token = req.headers.authorization;
  try {
    const result = await pool.query(
      "SELECT id, device, browser, ip_address, last_activity, created_at FROM user_sessions WHERE token = $1",
      [token]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Current session not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching current session:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Delete a specific session (logout that device)
router.delete("/sessions/:id", auth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      "DELETE FROM user_sessions WHERE id = $1 AND user_id = $2 RETURNING *",
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Session not found" });
    }
    res.json({ message: "Session terminated successfully" });
  } catch (error) {
    console.error("Error deleting session:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

// Delete all other sessions (logout all other devices)
router.delete("/sessions", auth, async (req, res) => {
  const token = req.headers.authorization;
  try {
    await pool.query(
      "DELETE FROM user_sessions WHERE user_id = $1 AND token != $2",
      [req.user.id, token]
    );
    res.json({ message: "All other sessions terminated successfully" });
  } catch (error) {
    console.error("Error deleting sessions:", error.message);
    res.status(500).json({ error: "Server Error" });
  }
});

module.exports = router;
