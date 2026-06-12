require("dotenv").config();
const { Pool } = require("pg");
const bcrypt = require("bcrypt");

const pool = new Pool({
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_DATABASE || "postgres",
  password: process.env.DB_PASSWORD || "admin",
  port: parseInt(process.env.DB_PORT || "5432"),
});

// Initialize database schema and default tables
const initDb = async () => {
  const createTableQuery = ` 
    CREATE TABLE IF NOT EXISTS urls (
      id VARCHAR(50) PRIMARY KEY,
      original VARCHAR(2048) NOT NULL,
      short VARCHAR(255) NOT NULL,
      alias VARCHAR(50) UNIQUE NOT NULL,
      clicks INT DEFAULT 0,
      expiry VARCHAR(50) NOT NULL,
      user_id INT
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      url_limit_used INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      email VARCHAR(150) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id SERIAL PRIMARY KEY,
      site_name VARCHAR(100),
      logo_url TEXT,
      meta_title VARCHAR(255),
      meta_description TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS email_settings (
      id SERIAL PRIMARY KEY,
      smtp_host VARCHAR(255),
      smtp_port INT,
      smtp_email VARCHAR(255),
      smtp_password VARCHAR(255),
      from_name VARCHAR(255),
      reply_email VARCHAR(255),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS email_templates (
      id SERIAL PRIMARY KEY,
      template_name VARCHAR(100) UNIQUE NOT NULL,
      subject VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id SERIAL PRIMARY KEY,
      recipient_email VARCHAR(255) NOT NULL,
      template_name VARCHAR(255),
      subject VARCHAR(255),
      status VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS login_otps (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      otp VARCHAR(10) NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS signup_otps (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      otp VARCHAR(10) NOT NULL,
      guest_url_ids TEXT,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      token VARCHAR(255) UNIQUE NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      device VARCHAR(255),
      browser VARCHAR(255),
      ip_address VARCHAR(255),
      last_activity TIMESTAMP DEFAULT NOW(),
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS premium_plans (
      id SERIAL PRIMARY KEY,
      plan_code VARCHAR(20) UNIQUE NOT NULL,
      plan_name VARCHAR(50) NOT NULL,
      price DECIMAL(10,2) DEFAULT 0,
      duration_days INT DEFAULT 0,
      url_limit INT DEFAULT 10,
      features JSONB DEFAULT '[]',
      status VARCHAR(20) DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS payment_config (
      id SERIAL PRIMARY KEY,
      razorpay_enabled BOOLEAN DEFAULT FALSE,
      razorpay_key_id VARCHAR(255),
      razorpay_secret VARCHAR(255),
      manual_enabled BOOLEAN DEFAULT FALSE,
      upi_id VARCHAR(255),
      upi_qr_url TEXT,
      bank_name VARCHAR(255),
      account_holder VARCHAR(255),
      account_number VARCHAR(255),
      ifsc VARCHAR(50),
      manual_instructions TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE SET NULL,
      plan_id INT REFERENCES premium_plans(id),
      amount DECIMAL(10,2) NOT NULL,
      payment_method VARCHAR(50),
      payment_reference VARCHAR(255),
      proof_url TEXT,
      status VARCHAR(20) DEFAULT 'pending',
      admin_note TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_subscriptions (
      id SERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE CASCADE,
      plan_id INT REFERENCES premium_plans(id),
      start_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expiry_date TIMESTAMP,
      status VARCHAR(20) DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS subscription_renewals (
      id SERIAL PRIMARY KEY,
      subscription_id INTEGER,
      user_id INTEGER NOT NULL,
      transaction_id INTEGER,
      amount NUMERIC(10,2),
      payment_method VARCHAR(50),
      renewal_type VARCHAR(50) DEFAULT 'user_renewal',
      old_expiry TIMESTAMP,
      new_expiry TIMESTAMP,
      extended_by_admin_id INTEGER,
      renewed_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS subscription_notifications (
      id SERIAL PRIMARY KEY,
      subscription_id INTEGER NOT NULL,
      notification_type VARCHAR(50) NOT NULL,
      sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;
  try {
    const client = await pool.connect();
    console.log("Database connection: Connected successfully to PostgreSQL!");

    await client.query(createTableQuery);
    // Make sure optional columns are present in tables
    await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS url_limit_used INT DEFAULT 0");
    await client.query("ALTER TABLE urls ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id)");
    await client.query("ALTER TABLE urls ADD COLUMN IF NOT EXISTS expiry_reminder_sent BOOLEAN DEFAULT FALSE");
    await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT true");
    await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE");

    // Premium plan columns on users
    await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS plan VARCHAR(20) DEFAULT 'free'");
    await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMP");
    
    // Add password column to urls
    await client.query("ALTER TABLE urls ADD COLUMN IF NOT EXISTS password VARCHAR(255)");

    // Create click_logs table for analytics
    await client.query(`
      CREATE TABLE IF NOT EXISTS click_logs (
        id SERIAL PRIMARY KEY,
        url_id VARCHAR(50) REFERENCES urls(id) ON DELETE CASCADE,
        clicked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        ip_address VARCHAR(50),
        browser VARCHAR(100)
      );
    `);
    
    // Add price_label to premium_plans
    await client.query("ALTER TABLE premium_plans ADD COLUMN IF NOT EXISTS price_label VARCHAR(50) DEFAULT ''");
    await client.query("UPDATE premium_plans SET price_label = 'forever' WHERE plan_code = 'FREE' AND (price_label IS NULL OR price_label = '')");
    await client.query("UPDATE premium_plans SET price_label = 'for pricing' WHERE plan_code = 'PREMIUM' AND (price_label IS NULL OR price_label = '')");

    // Email Settings Migration
    await client.query("ALTER TABLE email_settings ADD COLUMN IF NOT EXISTS provider VARCHAR(20) DEFAULT 'SMTP'");
    await client.query("ALTER TABLE email_settings ADD COLUMN IF NOT EXISTS resend_api_key VARCHAR(255)");
    await client.query("ALTER TABLE email_settings ADD COLUMN IF NOT EXISTS resend_from_email VARCHAR(255)");
    await client.query("ALTER TABLE email_settings ADD COLUMN IF NOT EXISTS email_enabled BOOLEAN DEFAULT TRUE");

    console.log("Database schema: Table 'urls' is ready!");

    // Populate initial mockup links if DB is empty
    const checkEmpty = await client.query("SELECT COUNT(*) FROM urls");
    const count = parseInt(checkEmpty.rows[0].count);

    if (count === 0) {
      console.log("Database seeding: Table 'urls' is empty, inserting initial links...");
      const insertQuery = `
        INSERT INTO urls (id, original, short, alias, clicks, expiry) VALUES
        ('link-1', 'https://github.com/facebook/react', 'http://localhost:5000/react-repo', 'react-repo', 145, '2026-06-30'),
        ('link-2', 'https://tailwindcss.com/docs', 'http://localhost:5000/tailwind-docs', 'tailwind-docs', 84, '2026-12-15')
      `;
      await client.query(insertQuery);
      console.log("Database seeding: Initial seed links inserted successfully!");
    } else {
      console.log(`Database seeding: Table contains ${count} links, skipping seeder.`);
    }

    // Create default admin account if table is empty
    const adminCheck = await client.query("SELECT COUNT(*) FROM admins");
    if (parseInt(adminCheck.rows[0].count) === 0) {
      const hashedPassword = await bcrypt.hash("admin123", 10);
      await client.query(`
        INSERT INTO admins (email, password)
        VALUES ($1, $2)
      `, ['admin@gmail.com', hashedPassword]);
      console.log("Database seeding: Admin user created (admin@gmail.com)");
    } else {
      console.log("Database seeding: Admin user already exists, skipping.");
    }

    // Make sure all customization settings columns exist
    await client.query("ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS footer_text TEXT");
    await client.query("ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS support_email VARCHAR(150)");
    await client.query("ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS contact_number VARCHAR(50)");
    await client.query("ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS copyright_text VARCHAR(255)");

    // Setup default brand settings
    const settingsCheck = await client.query("SELECT COUNT(*) FROM site_settings");
    if (parseInt(settingsCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO site_settings (site_name, meta_title, meta_description, footer_text, support_email, contact_number, copyright_text)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        'URL Shortener Platform',
        'URL Shortener Platform',
        'Create and manage shortened URLs',
        'Create short URLs, track clicks, and manage links through a simple and secure platform.',
        'support@urlshortener.com',
        '+91 9876567890',
        '© 2026 URL Shortener Platform. All rights reserved.'
      ]);
      console.log("Database seeding: Default site settings created");
    } else {
      // Fill null brand fields with standard defaults
      await client.query(`
        UPDATE site_settings
        SET footer_text = COALESCE(footer_text, 'Create short URLs, track clicks, and manage links through a simple and secure platform.'),
            support_email = COALESCE(support_email, 'support@urlshortener.com'),
            contact_number = COALESCE(contact_number, '+91 9876567890'),
            copyright_text = COALESCE(copyright_text, '© 2026 URL Shortener Platform. All rights reserved.')
        WHERE id = (SELECT id FROM site_settings LIMIT 1)
      `);
      // Update previous placeholder numbers to the new contact number
      await client.query(`
        UPDATE site_settings
        SET contact_number = '+91 9876567890'
        WHERE contact_number = '+1 (555) 000-0000' OR contact_number = '+1 (555) 000-'
      `);
      console.log("Database seeding: Site settings columns updated, skipping seeder.");
    }

    // Create default email settings if empty
    const emailSettingsCheck = await client.query("SELECT COUNT(*) FROM email_settings");
    if (parseInt(emailSettingsCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO email_settings (smtp_host, smtp_port, smtp_email, smtp_password, from_name, reply_email)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        "smtp.gmail.com",
        587,
        "support@urlshortener.com",
        "password",
        "URL Shortener Team",
        "support@urlshortener.com"
      ]);
      console.log("Database seeding: Default email settings created");
    }

    // Seed default email templates if empty
    const emailTemplatesCheck = await pool.query("SELECT COUNT(*) FROM email_templates");
    if (parseInt(emailTemplatesCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO email_templates (template_name, subject, body) VALUES
        ('Welcome Email', 'Welcome to URL Shortener Platform', 'Hello {{name}},\n\nWelcome to our platform.\n\nRegards,\n{{site_name}}'),
        ('Password Reset Email', 'Reset Your Password', 'Hello {{name}},\n\nPlease reset your password using the following link: {{reset_link}}.\n\nRegards,\n{{site_name}}'),
        ('URL Created Email', 'New URL Shortened Successfully', 'Hello {{name}},\n\nYour new short URL has been created:\nOriginal: {{original_url}}\nShort: {{short_url}}\n\nRegards,\n{{site_name}}'),
        ('URL Expiry Reminder Email', 'URL Expiry Reminder', 'Hello {{name}},\n\nYour shortened URL {{short_url}} is expiring on {{expiry_date}}.\n\nRegards,\n{{site_name}}')
      `);
      console.log("Database seeding: Default email templates created");
    }

    // Ensure "Contact Form Reply" template is removed from the database
    await client.query("DELETE FROM email_templates WHERE template_name = 'Contact Form Reply'");

    // Seed or update Login OTP template to the requested clean layout
    const otpTemplateCheck = await client.query("SELECT COUNT(*) FROM email_templates WHERE template_name = 'Login OTP'");
    const loginOtpBody = 'Hello {{name}},\n\nYour login verification code is:\n\n{{otp}}\n\nThis code expires in 10 minutes.\n\nIf you did not attempt to log in, please ignore this email.\n\nRegards,\n{{site_name}}';
    
    if (parseInt(otpTemplateCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO email_templates (template_name, subject, body)
        VALUES ('Login OTP', 'Login Verification Code', $1)
      `, [loginOtpBody]);
      console.log("Database seeding: Login OTP template created");
    } else {
      // Force update of existing seed template so it matches the user request immediately
      await client.query(`
        UPDATE email_templates
        SET subject = 'Login Verification Code',
            body = $1
        WHERE template_name = 'Login OTP'
      `, [loginOtpBody]);
      console.log("Database seeding: Login OTP template updated");
    }

    // Seed or update Signup OTP template
    const signupOtpTemplateCheck = await client.query("SELECT COUNT(*) FROM email_templates WHERE template_name = 'Signup OTP'");
    const signupOtpBody = 'Hello {{name}},\n\nYour verification code is:\n\n{{otp}}\n\nRegards,\n{{site_name}}';
    
    if (parseInt(signupOtpTemplateCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO email_templates (template_name, subject, body)
        VALUES ('Signup OTP', 'Verify Your Email', $1)
      `, [signupOtpBody]);
      console.log("Database seeding: Signup OTP template created");
    } else {
      await client.query(`
        UPDATE email_templates
        SET subject = 'Verify Your Email',
            body = $1
        WHERE template_name = 'Signup OTP'
      `, [signupOtpBody]);
      console.log("Database seeding: Signup OTP template updated");
    }

    // Seed default premium plans if empty
    const plansCheck = await client.query("SELECT COUNT(*) FROM premium_plans");
    if (parseInt(plansCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO premium_plans (plan_code, plan_name, price, duration_days, url_limit, features, status) VALUES
        ('FREE', 'Free', 0, 0, 10, $1, 'active'),
        ('PREMIUM', 'Premium', 99, 30, 100, $2, 'active')
      `, [
        JSON.stringify(["Basic Click Analytics", "Custom Alias", "URL Expiry", "Dashboard Access"]),
        JSON.stringify(["Advanced Analytics", "QR Code Download", "Password Protected URLs", "Edit Existing URLs", "No Expiry Restriction", "Priority Support"])
      ]);
      console.log("Database seeding: Default premium plans created (Free + Premium)");
    } else {
      console.log("Database seeding: Premium plans already exist, skipping.");
    }
    // Seed default payment config if empty
    const payConfigCheck = await client.query("SELECT COUNT(*) FROM payment_config");
    if (parseInt(payConfigCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO payment_config (razorpay_enabled, manual_enabled, manual_instructions)
        VALUES (FALSE, FALSE, 'After completing the payment, enter the UTR/Transaction Reference Number and upload the payment screenshot. Premium access will be activated after admin verification.')
      `);
      console.log("Database seeding: Default payment config created");
    } else {
      console.log("Database seeding: Payment config already exists, skipping.");
    }

    // Seed renewal-related email templates
    const renewalTemplates = [
      {
        name: 'Premium Expiry Reminder 7 Days',
        subject: 'Your Premium Plan Expires in 7 Days',
        body: 'Hello {{name}},\n\nYour Premium subscription will expire in 7 days on {{expiry_date}}.\n\nRenew now to continue enjoying Premium benefits without interruption.\n\nRegards,\n{{site_name}}'
      },
      {
        name: 'Premium Expiry Reminder 3 Days',
        subject: 'Your Premium Plan Expires in 3 Days',
        body: 'Hello {{name}},\n\nYour Premium subscription will expire in 3 days on {{expiry_date}}.\n\nDon\'t lose access to your Premium features — renew today.\n\nRegards,\n{{site_name}}'
      },
      {
        name: 'Premium Expiry Reminder 1 Day',
        subject: 'Your Premium Plan Expires Tomorrow',
        body: 'Hello {{name}},\n\nYour Premium subscription expires tomorrow ({{expiry_date}}).\n\nThis is your last chance to renew before your account is downgraded to Free.\n\nRegards,\n{{site_name}}'
      },
      {
        name: 'Premium Expired',
        subject: 'Your Premium Plan Has Expired',
        body: 'Hello {{name}},\n\nYour Premium subscription has expired.\n\nYour account has been downgraded to the Free plan. You can renew anytime to restore Premium access.\n\nRegards,\n{{site_name}}'
      },
      {
        name: 'Premium Renewed Successfully',
        subject: 'Premium Plan Renewed Successfully',
        body: 'Hello {{name}},\n\nYour Premium plan has been renewed successfully!\n\nPlan: Premium\nRenewed Until: {{new_expiry}}\nAmount Paid: ₹{{amount}}\n\nThank you for continuing with Premium.\n\nRegards,\n{{site_name}}'
      },
      {
        name: 'Premium Purchased Successfully',
        subject: 'Premium Plan Purchased Successfully',
        body: 'Hello {{name}},\n\nThank you for purchasing our Premium plan! Your subscription is now active.\n\nPlan: Premium\nExpiry Date: {{new_expiry}}\nAmount Paid: ₹{{amount}}\n\nEnjoy your premium features!\n\nRegards,\n{{site_name}}'
      }
    ];

    for (const tmpl of renewalTemplates) {
      const exists = await client.query("SELECT COUNT(*) FROM email_templates WHERE template_name = $1", [tmpl.name]);
      if (parseInt(exists.rows[0].count) === 0) {
        await client.query(
          "INSERT INTO email_templates (template_name, subject, body) VALUES ($1, $2, $3)",
          [tmpl.name, tmpl.subject, tmpl.body]
        );
        console.log(`Database seeding: '${tmpl.name}' email template created`);
      }
    }

    client.release();
  } catch (error) {
    console.error("Database connection failed:", error.message);
    console.error("Please verify your credentials in the backend/.env file and ensure your PostgreSQL service is running.");
  }
};

initDb();

module.exports = pool;
