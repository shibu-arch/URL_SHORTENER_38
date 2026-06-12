const pool = require("../db");

/**
 * Subscription Scheduler
 * Daily checks for subscription expiry reminders and auto-downgrade.
 * Uses the subscription_notifications table (not boolean flags) for audit history.
 */

async function checkSubscriptionReminders() {
  try {
    const { sendEmail } = require("../mailer");
    const now = new Date();

    // Get all active premium subscriptions with expiry dates
    const subsResult = await pool.query(`
      SELECT
        s.id AS subscription_id,
        s.user_id,
        s.expiry_date,
        u.full_name,
        u.email,
        u.plan
      FROM user_subscriptions s
      INNER JOIN users u ON s.user_id = u.id
      WHERE s.status = 'active'
        AND s.expiry_date IS NOT NULL
        AND u.plan = 'premium'
      ORDER BY s.expiry_date ASC
    `);

    if (subsResult.rows.length === 0) {
      console.log("[Subscription Scheduler] No active premium subscriptions found.");
      return;
    }

    console.log(`[Subscription Scheduler] Checking ${subsResult.rows.length} active subscription(s)...`);

    for (const sub of subsResult.rows) {
      const expiry = new Date(sub.expiry_date);
      const daysLeft = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

      // Determine which notifications to send based on days remaining
      const notifications = [];

      if (daysLeft <= 0) {
        notifications.push({ type: "expired", template: "Premium Expired" });
      }
      if (daysLeft === 1) {
        notifications.push({ type: "expiry_1_day", template: "Premium Expiry Reminder 1 Day" });
      }
      if (daysLeft === 3) {
        notifications.push({ type: "expiry_3_days", template: "Premium Expiry Reminder 3 Days" });
      }
      if (daysLeft === 7) {
        notifications.push({ type: "expiry_7_days", template: "Premium Expiry Reminder 7 Days" });
      }

      for (const notif of notifications) {
        // Check if this notification was already sent for this subscription's current expiry cycle
        // We check notifications sent AFTER the subscription's start_date to handle renewal resets
        const alreadySent = await pool.query(
          `SELECT id FROM subscription_notifications
           WHERE subscription_id = $1
             AND notification_type = $2
             AND sent_at > (
               SELECT COALESCE(
                 (SELECT MAX(renewed_on) FROM subscription_renewals WHERE subscription_id = $1),
                 (SELECT start_date FROM user_subscriptions WHERE id = $1)
               )
             )`,
          [sub.subscription_id, notif.type]
        );

        if (alreadySent.rows.length > 0) {
          continue; // Already sent for this cycle
        }

        // Handle expired subscriptions — auto-downgrade
        if (notif.type === "expired") {
          // Downgrade user
          await pool.query(
            "UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = $1",
            [sub.user_id]
          );
          // Mark subscription as expired
          await pool.query(
            "UPDATE user_subscriptions SET status = 'expired' WHERE id = $1",
            [sub.subscription_id]
          );
          console.log(`[Subscription Scheduler] Auto-downgraded user ${sub.email} (subscription ${sub.subscription_id})`);
        }

        // Send the email notification
        try {
          const emailRes = await sendEmail({
            templateName: notif.template,
            recipientEmail: sub.email,
            variables: {
              name: sub.full_name,
              expiry_date: expiry.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              }),
            },
          });

          if (emailRes.success) {
            // Log notification in the audit table
            await pool.query(
              "INSERT INTO subscription_notifications (subscription_id, notification_type) VALUES ($1, $2)",
              [sub.subscription_id, notif.type]
            );
            console.log(`[Subscription Scheduler] Sent '${notif.type}' notification to ${sub.email}`);
          } else {
            console.error(`[Subscription Scheduler] Failed to send '${notif.type}' to ${sub.email}:`, emailRes.error);
          }
        } catch (emailErr) {
          console.error(`[Subscription Scheduler] Email error for ${sub.email}:`, emailErr.message);
        }
      }
    }

    console.log("[Subscription Scheduler] Check completed.");
  } catch (error) {
    console.error("[Subscription Scheduler] Error running scheduler:", error.message);
  }
}

function startSubscriptionScheduler() {
  try {
    const cron = require("node-cron");

    // Run daily at 9:00 AM
    cron.schedule("0 9 * * *", async () => {
      console.log("[Subscription Scheduler] Running daily subscription check...");
      await checkSubscriptionReminders();
    });

    console.log("[Subscription Scheduler] Cron job registered (daily at 9:00 AM)");

    // Also run 10 seconds after startup for immediate catch-up
    setTimeout(checkSubscriptionReminders, 10000);
  } catch (err) {
    // node-cron not installed — fall back to setInterval
    console.warn("[Subscription Scheduler] node-cron not available, falling back to setInterval (every 12 hours)");
    setInterval(checkSubscriptionReminders, 12 * 60 * 60 * 1000);
    setTimeout(checkSubscriptionReminders, 10000);
  }
}

module.exports = {
  checkSubscriptionReminders,
  startSubscriptionScheduler,
};
