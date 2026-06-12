const jwt = require("jsonwebtoken");
const pool = require("../db");

async function auth(req, res, next) {

 const token =
  req.headers.authorization;

 if (!token) {
  return res.status(401).json({
   error: "No token"
  });
 }

 try {

  const verified =
   jwt.verify(
    token,
    process.env.JWT_SECRET
   );

  // Verify the session still exists in the database (guards against use after logout)
  const session = await pool.query(
   "SELECT id FROM user_sessions WHERE token = $1",
   [token]
  );

  if (session.rows.length === 0) {
   return res.status(401).json({
    error: "Session expired"
   });
  }

  req.user = verified;

  // Update session last_activity asynchronously (fire and forget)
  pool.query(
    "UPDATE user_sessions SET last_activity = NOW() WHERE token = $1",
    [token]
  ).catch(err => console.error("Session activity update error:", err.message));

  next();

 } catch (error) {

  return res.status(401).json({
   error: "Invalid token"
  });

 }
}

module.exports = auth;
