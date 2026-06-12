const pool = require("../db");
const UAParser = require("ua-parser-js");

// Helper to create a session record after successful authentication
async function createSession(userId, token, req) {
  try {
    const parser = new UAParser(req.headers["user-agent"]);
    const browserName = parser.getBrowser().name || "Unknown";
    const osName = parser.getOS().name || "Unknown";
    const deviceModel = parser.getDevice().model || "Desktop";
    const browser = `${browserName} - ${osName}`;
    const device = deviceModel;
    const ip = req.headers["x-forwarded-for"] || req.connection?.remoteAddress || req.ip || "Unknown";

    await pool.query(
      `INSERT INTO user_sessions (user_id, token, device, browser, ip_address)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, token, device, browser, ip]
    );
  } catch (err) {
    console.error("Error creating session:", err.message);
  }
}

module.exports = createSession;
