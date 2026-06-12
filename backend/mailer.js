const nodemailer = require("nodemailer");
const pool = require("./db");
const { Resend } = require("resend");

/**
 * Send an email using database-configured SMTP settings and templates.
 * @param {Object} params
 * @param {string} params.templateName - Name of the template in email_templates table
 * @param {string} params.recipientEmail - Recipient email address
 * @param {Object} params.variables - Object containing placeholder values to replace in subject and body
 */
async function sendEmail({ templateName, recipientEmail, variables = {}, ignoreEmailDisabled = false }) {
  try {
    // 1. Fetch SMTP settings
    const settingsRes = await pool.query("SELECT * FROM email_settings LIMIT 1");
    if (settingsRes.rows.length === 0) {
      throw new Error("SMTP/Email settings not configured in database.");
    }
    const smtp = settingsRes.rows[0];

    // Check if email sending is enabled
    if (smtp.email_enabled === false && !ignoreEmailDisabled) {
      // Fetch the requested email template to log the subject
      const templateRes = await pool.query("SELECT * FROM email_templates WHERE template_name = $1", [templateName]);
      const template = templateRes.rows[0] || { subject: templateName, body: "" };
      
      let siteName = "URL Shortener";
      try {
        const siteSettingsRes = await pool.query("SELECT site_name FROM site_settings LIMIT 1");
        if (siteSettingsRes.rows.length > 0 && siteSettingsRes.rows[0].site_name) {
          siteName = siteSettingsRes.rows[0].site_name;
        }
      } catch (err) {
        console.error("Error reading site settings in mailer:", err.message);
      }
      
      const mergedVariables = {
        site_name: siteName,
        ...variables
      };
      const replacePlaceholders = (text, vars) => {
        if (!text) return "";
        return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
          return vars[key] !== undefined ? vars[key] : match;
        });
      };
      const renderedSubject = replacePlaceholders(template.subject, mergedVariables);

      console.log(`[Mailer] Email sending is disabled. Logging skip to ${recipientEmail}`);
      await pool.query(
        "INSERT INTO email_logs (recipient_email, template_name, subject, status) VALUES ($1, $2, $3, $4)",
        [recipientEmail, templateName, renderedSubject, "Disabled"]
      );
      return { success: true, disabled: true };
    }

    // 2. Fetch the requested email template
    const templateRes = await pool.query("SELECT * FROM email_templates WHERE template_name = $1", [templateName]);
    if (templateRes.rows.length === 0) {
      throw new Error(`Email template '${templateName}' not found.`);
    }
    const template = templateRes.rows[0];

    // 3. Get website name from site settings to use as default for {{site_name}}
    let siteName = "URL Shortener";
    try {
      const siteSettingsRes = await pool.query("SELECT site_name FROM site_settings LIMIT 1");
      if (siteSettingsRes.rows.length > 0 && siteSettingsRes.rows[0].site_name) {
        siteName = siteSettingsRes.rows[0].site_name;
      }
    } catch (err) {
      console.error("Error reading site settings in mailer:", err.message);
    }

    const mergedVariables = {
      site_name: siteName,
      ...variables
    };

    // 4. Interpolate variables in Subject and Body (supporting spaces inside curly braces)
    const replacePlaceholders = (text, vars) => {
      if (!text) return "";
      return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
        return vars[key] !== undefined ? vars[key] : match;
      });
    };

    const renderedSubject = replacePlaceholders(template.subject, mergedVariables);
    const renderedBody = replacePlaceholders(template.body, mergedVariables);

    const provider = smtp.provider ? smtp.provider.toUpperCase() : "SMTP";

    if (provider === "RESEND") {
      if (!smtp.resend_api_key) {
        throw new Error("Resend API key is not configured.");
      }
      const resend = new Resend(smtp.resend_api_key);
      const fromEmail = smtp.resend_from_email || "onboarding@resend.dev";
      const fromName = smtp.from_name || "URL Shortener Team";

      console.log("Provider:", provider);
      console.log("From:", fromEmail);
      console.log("To:", recipientEmail);

      const mailOptions = {
        from: `"${fromName}" <${fromEmail}>`,
        to: [recipientEmail],
        subject: renderedSubject,
        text: renderedBody,
        html: renderedBody.replace(/\n/g, "<br/>"),
      };

      try {
        const response = await resend.emails.send(mailOptions);
        console.log("Resend API response:", response);
        const { data, error } = response || {};
        
        if (error) {
          throw new Error(error.message || JSON.stringify(error));
        }

        // Log Success
        await pool.query(
          "INSERT INTO email_logs (recipient_email, template_name, subject, status) VALUES ($1, $2, $3, $4)",
          [recipientEmail, templateName, renderedSubject, "Sent"]
        );

        return { success: true };
      } catch (sendError) {
        console.error("Error sending mail through Resend:", sendError.message);

        // Log Failure
        await pool.query(
          "INSERT INTO email_logs (recipient_email, template_name, subject, status) VALUES ($1, $2, $3, $4)",
          [recipientEmail, templateName, renderedSubject, "Failed"]
        );

        return { success: false, error: sendError.message };
      }
    } else {
      // SMTP provider
      // 5. Configure Nodemailer Transporter
      const transporter = nodemailer.createTransport({
        host: smtp.smtp_host,
        port: parseInt(smtp.smtp_port) || 587,
        secure: parseInt(smtp.smtp_port) === 465,
        auth: {
          user: smtp.smtp_email,
          pass: smtp.smtp_password,
        },
        tls: {
          rejectUnauthorized: false
        }
      });

      // 6. Define Mail Options
      const mailOptions = {
        from: `"${smtp.from_name}" <${smtp.smtp_email}>`,
        to: recipientEmail,
        subject: renderedSubject,
        text: renderedBody,
        replyTo: smtp.reply_email || smtp.smtp_email
      };

      // 7. Send Mail and log result
      try {
        await transporter.sendMail(mailOptions);
        
        // Log Success
        await pool.query(
          "INSERT INTO email_logs (recipient_email, template_name, subject, status) VALUES ($1, $2, $3, $4)",
          [recipientEmail, templateName, renderedSubject, "Sent"]
        );
        
        return { success: true };
      } catch (sendError) {
        console.error("Error sending mail through SMTP:", sendError.message);
        
        // Log Failure
        await pool.query(
          "INSERT INTO email_logs (recipient_email, template_name, subject, status) VALUES ($1, $2, $3, $4)",
          [recipientEmail, templateName, renderedSubject, "Failed"]
        );

        return { success: false, error: sendError.message };
      }
    }
  } catch (error) {
    console.error("Mailer utility error:", error.message);
    return { success: false, error: error.message };
  }
}

module.exports = { sendEmail };
