const jwt = require("jsonwebtoken");

function adminAuth(req, res, next) {
  const token = req.headers.authorization;

  if (!token) {
    return res.status(401).json({
      error: "No token"
    });
  }

  try {
    const verified = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    if (verified.role !== "admin") {
      return res.status(403).json({
        error: "Admin access required"
      });
    }

    req.user = verified;
    next();
  } catch (error) {
    return res.status(401).json({
      error: "Invalid token"
    });
  }
}

module.exports = adminAuth;
