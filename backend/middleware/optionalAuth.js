const jwt = require("jsonwebtoken");

function optionalAuth(req, res, next) {
  const token = req.headers.authorization;
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    req.user = verified;
    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

module.exports = optionalAuth;
