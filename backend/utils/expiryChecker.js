const pool = require("../db");

// Expiry reminder automated checks
async function checkUrlExpirations() {
  try {
    const todayStr = new Date().toISOString().split("T")[0];
    const tomorrowStr = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    // Query URLs expiring today or tomorrow where reminder has not been sent and owner exists
    const query = `
      SELECT u.id, u.original, u.short, u.expiry, u.user_id, us.full_name, us.email
      FROM urls u
      INNER JOIN users us ON u.user_id = us.id
      WHERE u.expiry != 'No Expiry'
        AND u.expiry >= $1
        AND u.expiry <= $2
        AND u.expiry_reminder_sent = FALSE
    `;
    const res = await pool.query(query, [todayStr, tomorrowStr]);

    if (res.rows.length > 0) {
      console.log(`[Expiry Checker] Found ${res.rows.length} URL(s) nearing expiration. Dispatching reminders...`);
      const { sendEmail } = require("../mailer");
      
      for (const row of res.rows) {
        try {
          const emailRes = await sendEmail({
            templateName: "URL Expiry Reminder Email",
            recipientEmail: row.email,
            variables: {
              name: row.full_name,
              short_url: row.short,
              expiry_date: row.expiry
            }
          });
          
          if (emailRes.success) {
            await pool.query("UPDATE urls SET expiry_reminder_sent = TRUE WHERE id = $1", [row.id]);
            console.log(`[Expiry Checker] Reminder email sent to ${row.email} for URL ID: ${row.id}`);
          } else {
            console.error(`[Expiry Checker] Failed to send reminder email to ${row.email}:`, emailRes.error);
          }
        } catch (err) {
          console.error(`[Expiry Checker] Error processing reminder for URL ID: ${row.id}:`, err.message);
        }
      }
    }
  } catch (error) {
    console.error("[Expiry Checker] Error running checker:", error.message);
  }
}

function startExpiryChecker() {
  // Start background interval (runs every 12 hours)
  setInterval(checkUrlExpirations, 12 * 60 * 60 * 1000);

  // Run a check 5 seconds after startup
  setTimeout(checkUrlExpirations, 5000);
}

module.exports = {
  checkUrlExpirations,
  startExpiryChecker
};
