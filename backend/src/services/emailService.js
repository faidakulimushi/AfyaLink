const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
};

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]));

const sendDonationConfirmationEmail = async ({
  email,
  campaignTitle,
  amountKes,
  reference,
  method,
}) => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    logger.warn('Email not configured — skipping donation confirmation email.');
    return;
  }

  try {
    const safeTitle = escapeHtml(campaignTitle);
    await createTransporter().sendMail({
      from: `"AfyaLink" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Your AfyaLink donation is confirmed',
      text: `Your KES ${amountKes} donation to "${campaignTitle}" was confirmed. Reference: ${reference}. Payment method: ${method}.`,
      html: `<p>Your donation of <strong>KES ${amountKes}</strong> to <strong>${safeTitle}</strong> has been confirmed.</p><p>Reference: <code>${escapeHtml(reference)}</code></p><p>Payment method: ${escapeHtml(method)}.</p>`,
    });
    logger.info(`Donation confirmation email sent for reference ${reference}.`);
  } catch (error) {
    logger.error(`Failed to send donation confirmation email for ${reference}: ${error.message}`);
  }
};

/**
 * Send an emergency alert email to the admin Gmail.
 */
const sendEmergencyAlertEmail = async (emergencyCase) => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    logger.warn('Email not configured — skipping emergency email alert.');
    return;
  }

  try {
    const transporter = createTransporter();

    const patientName   = emergencyCase.patient?.fullName  || 'Unknown patient';
    const patientAge    = emergencyCase.patient?.age        || 'N/A';
    const patientGender = emergencyCase.patient?.gender     || 'N/A';
    const location      = emergencyCase.patient?.campLocation || emergencyCase.location || 'N/A';
    const priority      = (emergencyCase.priorityLevel || 'unknown').toUpperCase();
    const symptoms      = emergencyCase.symptoms            || 'No symptoms described';
    const reportedBy    = emergencyCase.reportedBy?.fullName || 'Unknown';
    const caseId        = emergencyCase._id;
    const reportedAt    = new Date(emergencyCase.reportedAt || Date.now()).toLocaleString('en-KE', {
      timeZone: 'Africa/Nairobi',
      dateStyle: 'full',
      timeStyle: 'short',
    });

    const priorityColor = {
      CRITICAL: '#DC2626',
      HIGH:     '#EA580C',
      MEDIUM:   '#CA8A04',
      LOW:      '#16A34A',
    }[priority] || '#2563EB';

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#1E293B,#0F172A);padding:28px 32px;text-align:center;">
            <p style="margin:0;font-size:28px;">🏥</p>
            <h1 style="margin:8px 0 4px;color:#ffffff;font-size:22px;letter-spacing:-0.5px;">AfyaLink Emergency Alert</h1>
            <p style="margin:0;color:rgba(255,255,255,0.6);font-size:13px;">Every Alert Can Save a Life</p>
          </td>
        </tr>

        <!-- Priority banner -->
        <tr>
          <td style="background:${priorityColor};padding:12px 32px;text-align:center;">
            <p style="margin:0;color:#ffffff;font-weight:700;font-size:15px;letter-spacing:1px;">
              ⚠️ PRIORITY: ${priority}
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 24px;color:#1E293B;font-size:15px;line-height:1.6;">
              A new emergency case has been reported on the AfyaLink platform. Immediate attention may be required.
            </p>

            <!-- Patient info -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border-radius:8px;overflow:hidden;margin-bottom:24px;">
              <tr><td colspan="2" style="padding:12px 16px;background:#E2E8F0;font-weight:700;font-size:13px;color:#475569;text-transform:uppercase;letter-spacing:0.5px;">Patient Details</td></tr>
              <tr><td style="padding:10px 16px;color:#64748B;font-size:13px;width:140px;">Full Name</td><td style="padding:10px 16px;color:#1E293B;font-weight:600;font-size:13px;">${patientName}</td></tr>
              <tr style="background:#fff;"><td style="padding:10px 16px;color:#64748B;font-size:13px;">Age</td><td style="padding:10px 16px;color:#1E293B;font-weight:600;font-size:13px;">${patientAge} years</td></tr>
              <tr><td style="padding:10px 16px;color:#64748B;font-size:13px;">Gender</td><td style="padding:10px 16px;color:#1E293B;font-weight:600;font-size:13px;">${patientGender}</td></tr>
              <tr style="background:#fff;"><td style="padding:10px 16px;color:#64748B;font-size:13px;">Location</td><td style="padding:10px 16px;color:#1E293B;font-weight:600;font-size:13px;">${location}</td></tr>
            </table>

            <!-- Case info -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border-radius:8px;overflow:hidden;margin-bottom:24px;">
              <tr><td colspan="2" style="padding:12px 16px;background:#E2E8F0;font-weight:700;font-size:13px;color:#475569;text-transform:uppercase;letter-spacing:0.5px;">Case Details</td></tr>
              <tr><td style="padding:10px 16px;color:#64748B;font-size:13px;width:140px;">Case ID</td><td style="padding:10px 16px;color:#1E293B;font-size:12px;font-family:monospace;">${caseId}</td></tr>
              <tr style="background:#fff;"><td style="padding:10px 16px;color:#64748B;font-size:13px;">Reported By</td><td style="padding:10px 16px;color:#1E293B;font-weight:600;font-size:13px;">${reportedBy}</td></tr>
              <tr><td style="padding:10px 16px;color:#64748B;font-size:13px;">Reported At</td><td style="padding:10px 16px;color:#1E293B;font-size:13px;">${reportedAt}</td></tr>
            </table>

            <!-- Symptoms -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;margin-bottom:28px;">
              <tr><td style="padding:12px 16px;font-weight:700;font-size:13px;color:#991B1B;text-transform:uppercase;letter-spacing:0.5px;">Symptoms / Description</td></tr>
              <tr><td style="padding:0 16px 14px;color:#7F1D1D;font-size:14px;line-height:1.7;">${symptoms}</td></tr>
            </table>

            <!-- CTA -->
            <div style="text-align:center;margin-bottom:8px;">
              <a href="http://localhost:5173/emergency" style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#2563EB,#1D4ED8);color:#ffffff;font-weight:700;font-size:15px;border-radius:8px;text-decoration:none;">
                View Emergency Dashboard →
              </a>
            </div>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="padding:20px 32px;border-top:1px solid #E2E8F0;text-align:center;">
            <p style="margin:0;color:#94A3B8;font-size:12px;">AfyaLink · Kakuma, Kenya · faidakulimushi431@gmail.com</p>
            <p style="margin:4px 0 0;color:#CBD5E1;font-size:11px;">This is an automated alert from the AfyaLink Emergency Healthcare Platform.</p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

    await transporter.sendMail({
      from: `"AfyaLink Alerts 🏥" <${process.env.GMAIL_USER}>`,
      to: process.env.ALERT_EMAIL || process.env.GMAIL_USER,
      subject: `🚨 [${priority}] New Emergency Case — ${patientName}`,
      html,
    });

    logger.info(`Emergency alert email sent for case ${caseId}`);
  } catch (error) {
    logger.error(`Failed to send emergency email: ${error.message}`);
  }
};

module.exports = { sendEmergencyAlertEmail, sendDonationConfirmationEmail };
