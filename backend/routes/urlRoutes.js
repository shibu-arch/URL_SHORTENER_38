const express = require("express");
const bcrypt = require("bcrypt");
const UAParser = require("ua-parser-js");
const pool = require("../db");
const auth = require("../middleware/auth");
const optionalAuth = require("../middleware/optionalAuth");
const { getUserPlanDetails, isPremiumUser } = require("../utils/planHelpers");

const router = express.Router();
const PORT = 5000;

// Click logging helper function
async function logUrlClick(urlId, req) {
  try {
    const parser = new UAParser(req.headers["user-agent"]);
    const browserName = parser.getBrowser().name || "Unknown";
    const osName = parser.getOS().name || "Unknown";
    const browser = `${browserName} - ${osName}`;
    const ip = req.headers["x-forwarded-for"] || req.connection?.remoteAddress || req.ip || "Unknown";

    await pool.query(
      `INSERT INTO click_logs (url_id, ip_address, browser)
       VALUES ($1, $2, $3)`,
      [urlId, ip, browser]
    );

    await pool.query(
      "UPDATE urls SET clicks = clicks + 1 WHERE id = $1",
      [urlId]
    );
  } catch (err) {
    console.error("Error logging click:", err.message);
  }
}

// To get all shortened URLs from database
router.get("/urls", auth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM urls WHERE user_id = $1 ORDER BY id DESC", [req.user.id]);
    res.json(result.rows);
  } catch (error) {
    console.error("Error reading links from database:", error.message);
    res.status(500).json({ error: "Database error reading links" });
  }
});

// To shorten a new URL in database
router.post("/shorten", optionalAuth, async (req, res) => {
  const { originalUrl, customSlug, expiryDate, password } = req.body;

  if (!originalUrl) {
    return res.status(400).json({ error: "Original URL is required" });
  }

  try {
    let userPlan = "free";
    let isPremium = false;
    if (req.user) {
      const planDetails = await getUserPlanDetails(req.user.id);
      userPlan = planDetails.plan;
      isPremium = userPlan === "premium";
    }

    if (req.user) {
      // Get dynamic URL limit from user's plan
      const planResult = await pool.query("SELECT url_limit FROM premium_plans WHERE LOWER(plan_code) = $1 AND status = 'active'", [userPlan.toLowerCase()]);
      const urlLimit = planResult.rows.length > 0 ? planResult.rows[0].url_limit : 10;

      const countResult = await pool.query("SELECT COUNT(*) FROM urls WHERE user_id = $1", [req.user.id]);
      const count = parseInt(countResult.rows[0].count, 10);
      if (count >= urlLimit) {
        return res.status(403).json({ error: urlLimit <= 10 ? "Free plan limit reached. Upgrade to Premium to create more URLs." : "URL limit reached for your plan." });
      }
    }

    // Expiry restriction for Free users (max 30 days)
    if (!isPremium && expiryDate) {
      const maxExpiry = new Date();
      maxExpiry.setDate(maxExpiry.getDate() + 30);
      const chosenExpiry = new Date(expiryDate);
      if (chosenExpiry > maxExpiry) {
        return res.status(403).json({ error: "Free plan allows a maximum 30 days expiry limit. Upgrade to Premium for unlimited expiry." });
      }
    }

    let slug = customSlug ? customSlug.trim() : "";
    if (slug) {
      const existsResult = await pool.query("SELECT * FROM urls WHERE alias = $1", [slug]);
      if (existsResult.rows.length > 0) {
        return res.status(400).json({ error: "Custom slug is already taken" });
      }
    } else {
      slug = Math.random().toString(36).substring(2, 7);
    }

    // Ensure the original link starts with http or https
    const formattedUrl = originalUrl.startsWith("http") 
      ? originalUrl 
      : `https://${originalUrl}`;

    const generatedShortUrl = `http://localhost:${PORT}/${slug}`;
    const id = Date.now().toString();
    const expiry = expiryDate || "No Expiry";

    // Hash the password if user is premium and provided one
    let hashedPassword = null;
    if (isPremium && password && password.trim()) {
      hashedPassword = await bcrypt.hash(password.trim(), 10);
    }

    // To insert new entry
    const insertResult = await pool.query(
      "INSERT INTO urls (id, original, short, alias, clicks, expiry, user_id, password) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *",
      [id, formattedUrl, generatedShortUrl, slug, 0, expiry, req.user ? req.user.id : null, hashedPassword]
    );

    let updatedLimitUsed = null;
    if (req.user) {
      const countResult = await pool.query("SELECT COUNT(*) FROM urls WHERE user_id = $1", [req.user.id]);
      updatedLimitUsed = parseInt(countResult.rows[0].count, 10);
    }

    res.status(201).json({
      ...insertResult.rows[0],
      url_limit_used: updatedLimitUsed
    });

    // Send URL Created Email asynchronously if user is logged in
    if (req.user) {
      pool.query("SELECT full_name, email FROM users WHERE id = $1", [req.user.id])
        .then(userRes => {
          if (userRes.rows.length > 0) {
            const dbUser = userRes.rows[0];
            const { sendEmail } = require("../mailer");
            sendEmail({
              templateName: "URL Created Email",
              recipientEmail: dbUser.email,
              variables: {
                name: dbUser.full_name,
                original_url: formattedUrl,
                short_url: generatedShortUrl
              }
            }).catch(err => console.error("URL shortened email sending failed:", err.message));
          }
        })
        .catch(err => console.error("Error reading user for email dispatch:", err.message));
    }
  } catch (error) {
    console.error("Error shortening link in database:", error.message);
    res.status(500).json({ error: "Database error shortening link" });
  }
});

// To delete url
router.delete("/urls/:id", auth, async (req, res) => {
  const { id } = req.params;

  try {
    const deleteResult = await pool.query("DELETE FROM urls WHERE id = $1 AND user_id = $2 RETURNING *", [id, req.user.id]);
    if (deleteResult.rows.length === 0) {
      return res.status(404).json({ error: "Link not found or unauthorized" });
    }
    res.json({ message: "Link deleted successfully" });
  } catch (error) {
    console.error("Error deleting link from database:", error.message);
    res.status(500).json({ error: "Database error deleting link" });
  }
});

// Edit URL details (Premium only)
router.put("/urls/:id", auth, async (req, res) => {
  const { id } = req.params;
  const { originalUrl, customSlug, expiryDate, password } = req.body;

  try {
    // 1. Verify URL exists and belongs to the user
    const urlCheck = await pool.query("SELECT * FROM urls WHERE id = $1 AND user_id = $2", [id, req.user.id]);
    if (urlCheck.rows.length === 0) {
      return res.status(404).json({ error: "Link not found or unauthorized" });
    }

    const currentLink = urlCheck.rows[0];

    // 2. Verify if user is Premium
    const isPremium = await isPremiumUser(req.user.id);
    if (!isPremium) {
      return res.status(403).json({ error: "Editing links is a Premium plan feature. Please upgrade your plan." });
    }

    // Validate originalUrl if provided
    let formattedUrl = currentLink.original;
    if (originalUrl) {
      formattedUrl = originalUrl.startsWith("http") ? originalUrl : `https://${originalUrl}`;
    }

    // Validate alias if changed
    let slug = currentLink.alias;
    if (customSlug && customSlug.trim() !== currentLink.alias) {
      slug = customSlug.trim();
      const existsResult = await pool.query("SELECT * FROM urls WHERE alias = $1 AND id != $2", [slug, id]);
      if (existsResult.rows.length > 0) {
        return res.status(400).json({ error: "Custom slug is already taken" });
      }
    }

    const expiry = expiryDate !== undefined ? (expiryDate || "No Expiry") : currentLink.expiry;

    // Handle password update
    let hashedPassword = currentLink.password;
    if (password !== undefined) {
      if (password === null || password.trim() === "") {
        hashedPassword = null;
      } else {
        hashedPassword = await bcrypt.hash(password.trim(), 10);
      }
    }

    const shortUrl = `http://localhost:${PORT}/${slug}`;

    // Update link
    const updateResult = await pool.query(
      `UPDATE urls 
       SET original = $1, alias = $2, expiry = $3, password = $4, short = $5
       WHERE id = $6 RETURNING *`,
      [formattedUrl, slug, expiry, hashedPassword, shortUrl, id]
    );

    res.json({ message: "Link updated successfully", link: updateResult.rows[0] });
  } catch (error) {
    console.error("Error editing link:", error.message);
    res.status(500).json({ error: "Server error updating link details" });
  }
});

// Advanced click analytics for a specific URL (Premium only)
router.get("/urls/:id/analytics", auth, async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Verify URL exists and belongs to the user
    const urlCheck = await pool.query("SELECT * FROM urls WHERE id = $1 AND user_id = $2", [id, req.user.id]);
    if (urlCheck.rows.length === 0) {
      return res.status(404).json({ error: "Link not found or unauthorized" });
    }

    const link = urlCheck.rows[0];

    // 2. Check if user is Premium
    const isPremium = await isPremiumUser(req.user.id);
    if (!isPremium) {
      return res.json({
        isPremium: false,
        totalClicks: link.clicks,
        message: "Upgrade to Premium to view detailed click trends"
      });
    }

    // 3. Query advanced analytics from click_logs
    const dailyResult = await pool.query(
      "SELECT COUNT(*) FROM click_logs WHERE url_id = $1 AND clicked_at >= NOW() - INTERVAL '1 day'",
      [id]
    );
    const weeklyResult = await pool.query(
      "SELECT COUNT(*) FROM click_logs WHERE url_id = $1 AND clicked_at >= NOW() - INTERVAL '7 days'",
      [id]
    );
    const monthlyResult = await pool.query(
      "SELECT COUNT(*) FROM click_logs WHERE url_id = $1 AND clicked_at >= NOW() - INTERVAL '30 days'",
      [id]
    );
    const lastClickedResult = await pool.query(
      "SELECT MAX(clicked_at) as last_clicked FROM click_logs WHERE url_id = $1",
      [id]
    );

    res.json({
      isPremium: true,
      totalClicks: link.clicks,
      daily: parseInt(dailyResult.rows[0].count, 10),
      weekly: parseInt(weeklyResult.rows[0].count, 10),
      monthly: parseInt(monthlyResult.rows[0].count, 10),
      lastClicked: lastClickedResult.rows[0]?.last_clicked || null
    });
  } catch (error) {
    console.error("Error fetching URL analytics:", error.message);
    res.status(500).json({ error: "Server error fetching analytics" });
  }
});

// POST endpoint to verify password protected urls
router.post("/verify-url-password", async (req, res) => {
  const { slug, password } = req.body;
  if (!slug || !password) {
    return res.status(400).json({ error: "Slug and password are required" });
  }

  try {
    const result = await pool.query("SELECT * FROM urls WHERE alias = $1", [slug]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "URL shortcut not found" });
    }

    const link = result.rows[0];

    // Check expiry
    const todayStr = new Date().toISOString().split("T")[0];
    if (link.expiry !== "No Expiry" && link.expiry < todayStr) {
      return res.status(410).json({ error: "This URL has expired" });
    }

    if (!link.password) {
      await logUrlClick(link.id, req);
      return res.json({ redirectUrl: link.original });
    }

    const isMatch = await bcrypt.compare(password, link.password);
    if (!isMatch) {
      return res.status(400).json({ error: "Incorrect password" });
    }

    // Log the click and return direct link
    await logUrlClick(link.id, req);
    res.json({ redirectUrl: link.original });
  } catch (err) {
    console.error("Error verifying URL password:", err.message);
    res.status(500).json({ error: "Server error during verification" });
  }
});

async function redirectSlug(req, res) {
  const { slug } = req.params;

  console.log(
    "Redirect Route Hit:",
    slug,
    new Date().toISOString()
  );

  try {
    const result = await pool.query(
      "SELECT * FROM urls WHERE alias = $1",
      [slug]
    );

    if (result.rows.length === 0) {
      return res.status(404).send("<h1>URL shortcut not found</h1>");
    }

    const link = result.rows[0];

    const todayStr = new Date().toISOString().split("T")[0];
    if (link.expiry !== "No Expiry" && link.expiry < todayStr) {
      return res.status(410).send(
        "<h1>This URL is Expired</h1>"
      );
    }

    // If password-protected, prompt the user for password
    if (link.password) {
      return res.send(`
<!DOCTYPE html>
<html>
<head>
  <title>Password Protected URL</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background-color: #f3f4f6;
      margin: 0;
      padding: 20px;
      box-sizing: border-box;
    }
    .card {
      background: white;
      padding: 30px;
      border-radius: 12px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
      width: 100%;
      max-w: 400px;
      text-align: left;
      border: 1px solid #e5e7eb;
    }
    h2 {
      margin: 0 0 10px 0;
      color: #1e3a8a;
      font-size: 20px;
      font-weight: 800;
    }
    p {
      color: #6b7280;
      font-size: 14px;
      margin: 0 0 20px 0;
    }
    label {
      display: block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      color: #4b5563;
      margin-bottom: 6px;
      letter-spacing: 0.05em;
    }
    input {
      width: 100%;
      padding: 12px;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      margin-bottom: 15px;
      box-sizing: border-box;
      outline: none;
      font-size: 14px;
      transition: border-color 0.15s ease;
    }
    input:focus {
      border-color: #f97316;
    }
    button {
      width: 100%;
      padding: 12px;
      background: #f97316;
      border: none;
      border-radius: 8px;
      color: white;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      transition: background-color 0.15s ease;
    }
    button:hover {
      background: #ea580c;
    }
    button:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }
    .error {
      color: #dc2626;
      font-size: 13px;
      font-weight: 600;
      margin-top: 10px;
      display: none;
    }
  </style>
</head>
<body>
  <div class="card">
    <h2>Enter Password</h2>
    <p>This URL is password protected. Please enter the password to proceed.</p>
    <form id="pwForm">
      <label for="password">Password</label>
      <input type="password" id="password" placeholder="Enter password" required autofocus />
      <button type="submit" id="submitBtn">Submit</button>
      <div id="errorMsg" class="error"></div>
    </form>
  </div>

  <script>
    document.getElementById("pwForm").addEventListener("submit", async function(e) {
      e.preventDefault();
      const pwInput = document.getElementById("password");
      const errorDiv = document.getElementById("errorMsg");
      const submitBtn = document.getElementById("submitBtn");
      
      errorDiv.style.display = "none";
      submitBtn.disabled = true;
      submitBtn.innerText = "Verifying...";
      
      try {
        const res = await fetch("/api/verify-url-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            slug: window.location.pathname.substring(1),
            password: pwInput.value
          })
        });
        
        const data = await res.json();
        if (res.ok && data.redirectUrl) {
          window.location.href = data.redirectUrl;
        } else {
          errorDiv.innerText = data.error || "Incorrect password. Please try again.";
          errorDiv.style.display = "block";
          pwInput.value = "";
          pwInput.focus();
        }
      } catch (err) {
        errorDiv.innerText = "Network error. Please try again later.";
        errorDiv.style.display = "block";
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = "Submit";
      }
    });
  </script>
</body>
</html>
      `);
    }

    // If not password-protected, log click and redirect
    await logUrlClick(link.id, req);
    res.redirect(link.original);

  } catch (error) {
    console.error(error);
    res.status(500).send("<h1>Server Error</h1>");
  }
}

module.exports = {
  router,
  redirectSlug
};
