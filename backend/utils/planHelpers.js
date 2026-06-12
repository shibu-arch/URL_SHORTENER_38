const pool = require("../db");

// Helper to get user plan and auto-expire premium if needed
async function getUserPlanDetails(userId) {
  if (!userId) return { plan: "free", plan_expires_at: null };
  try {
    const result = await pool.query(
      "SELECT plan, plan_expires_at FROM users WHERE id = $1",
      [userId]
    );
    if (result.rows.length === 0) return { plan: "free", plan_expires_at: null };
    
    let { plan, plan_expires_at } = result.rows[0];
    
    // Auto-expire Premium if current date passes expiration
    if (plan === "premium" && plan_expires_at && new Date(plan_expires_at) < new Date()) {
      plan = "free";
      plan_expires_at = null;
      await pool.query(
        "UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = $1",
        [userId]
      );
    }
    return { plan, plan_expires_at };
  } catch (err) {
    console.error("Error checking user plan details:", err.message);
    return { plan: "free", plan_expires_at: null };
  }
}

// Check if user is premium
async function isPremiumUser(userId) {
  const details = await getUserPlanDetails(userId);
  return details.plan === "premium";
}

module.exports = {
  getUserPlanDetails,
  isPremiumUser
};
