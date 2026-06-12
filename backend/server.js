const express = require("express");
const cors = require("cors");
const path = require("path");

// Import Route Modules
const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const { router: urlRoutes, redirectSlug } = require("./routes/urlRoutes");
const adminRoutes = require("./routes/adminRoutes");
const premiumRoutes = require("./routes/premiumRoutes");
const paymentRoutes = require("./routes/paymentRoutes");

// Expiry Checker Utility
const { startExpiryChecker } = require("./utils/expiryChecker");

// Subscription Scheduler (reminders + auto-downgrade)
const { startSubscriptionScheduler } = require("./utils/subscriptionScheduler");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Serve uploads folder statically
const uploadDir = path.join(__dirname, "uploads");
app.use("/uploads", express.static(uploadDir));

// API Route Registrations
app.use("/api/profile", profileRoutes);
app.use("/api", authRoutes);
app.use("/api", urlRoutes);
app.use("/api", adminRoutes);
app.use("/api", premiumRoutes);
app.use("/api", paymentRoutes);


// Root level slug redirects
app.get("/:slug", redirectSlug);

// Start background expiry checks
startExpiryChecker();

// Start subscription reminder scheduler
startSubscriptionScheduler();

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});