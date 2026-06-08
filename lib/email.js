/**
 * Transactional email via Nodemailer + Gmail SMTP.
 *
 * Requires (see .env.example):
 *   EMAIL_USER  - the Gmail address
 *   EMAIL_PASS  - a Gmail *App Password* (not the account password)
 *   EMAIL_FROM  - optional friendly From header
 *
 * If the credentials are not set, sending is skipped with a warning so local
 * development is never blocked. All senders are best-effort: a failure is
 * logged but never throws into the request path.
 */
const nodemailer = require("nodemailer");

const BRAND = "#a3e635";
const DARK = "#0c0c0e";

// Read credentials lazily at send-time so nodemon restarts (which re-run
// dotenv.config()) are reflected without needing to restart the whole process.
function getTransporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!user || !pass) return null;
  return nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
}

// Exposed so callers can guard: if (!isConfigured) skip UI elements etc.
const isConfigured = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

// Shared responsive shell so every email looks consistent and on-brand.
function layout(title, bodyHtml) {
  return `
  <div style="margin:0;padding:0;background:#f4f5f7;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <div style="max-width:600px;margin:0 auto;padding:24px;">
      <div style="background:${DARK};border-radius:16px 16px 0 0;padding:28px 32px;text-align:center;">
        <span style="font-size:26px;font-weight:800;letter-spacing:-0.5px;color:#fff;text-transform:uppercase;">
          court<span style="color:${BRAND};">nest</span>
        </span>
      </div>
      <div style="background:#ffffff;padding:32px;border:1px solid #eaecef;border-top:none;">
        <h1 style="margin:0 0 16px;font-size:22px;color:#111827;">${title}</h1>
        ${bodyHtml}
      </div>
      <div style="background:#ffffff;border-radius:0 0 16px 16px;border:1px solid #eaecef;border-top:none;padding:20px 32px;text-align:center;">
        <p style="margin:0;font-size:12px;color:#9ca3af;">
          © ${new Date().getFullYear()} CourtNest — Premium Court Rentals.<br/>
          This is an automated message, please do not reply.
        </p>
      </div>
    </div>
  </div>`;
}

function btn(label, href) {
  return `<a href="${href}" style="display:inline-block;background:${BRAND};color:#000;font-weight:700;text-decoration:none;padding:12px 26px;border-radius:999px;font-size:14px;">${label}</a>`;
}

async function send({ to, subject, html }) {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn(`[email] EMAIL_* not set — skipping "${subject}" to ${to}.`);
    return false;
  }
  const FROM = process.env.EMAIL_FROM || `CourtNest <${process.env.EMAIL_USER}>`;
  try {
    const info = await transporter.sendMail({ from: FROM, to, subject, html });
    console.log(`[email] ✅ Sent "${subject}" to ${to} (id: ${info.messageId})`);
    return true;
  } catch (err) {
    console.error(`[email] ❌ Failed to send "${subject}" to ${to}:`, err.message);
    return false;
  }
}

const APP_URL = process.env.APP_URL || "http://localhost:3000";

function sendWelcomeEmail(to, name) {
  const html = layout(
    `Welcome to CourtNest${name ? `, ${name}` : ""}! 🎾`,
    `<p style="color:#374151;line-height:1.7;font-size:15px;">
       Your account is ready. Book premium sports courts instantly — tennis,
       badminton, pickleball, basketball and more — and manage everything from
       your personal dashboard.
     </p>
     <p style="color:#374151;line-height:1.7;font-size:15px;">Ready to play?</p>
     <p style="margin:24px 0;">${btn("Browse Courts", `${APP_URL}/court`)}</p>`
  );
  return send({ to, subject: "Welcome to CourtNest 🎾", html });
}

// Shared table row helper used in all booking emails.
function row(label, value) {
  return `<tr>
     <td style="padding:8px 0;color:#6b7280;font-size:14px;">${label}</td>
     <td style="padding:8px 0;color:#111827;font-size:14px;font-weight:600;text-align:right;">${value}</td>
   </tr>`;
}

function sendBookingConfirmationEmail(booking) {
  if (!booking?.userEmail) return Promise.resolve(false);

  const slots = Array.isArray(booking.slots) ? booking.slots.join(", ") : "-";
  const amount =
    booking.paymentAmount != null
      ? `$${Number(booking.paymentAmount).toFixed(2)}`
      : "-";

  const html = layout(
    "Your booking is confirmed ✅",
    `<p style="color:#374151;line-height:1.7;font-size:15px;">
       Thanks for your payment — your court is booked. Here are the details:
     </p>
     <table style="width:100%;border-collapse:collapse;margin:18px 0;border-top:1px solid #eef0f2;">
       ${row("Court", booking.courtName || "-")}
       ${row("Type", booking.courtType || "-")}
       ${row("Date", booking.date || "-")}
       ${row("Slots", slots)}
       ${row("Amount paid", amount)}
       ${row("Transaction ID", booking.transactionId || "-")}
     </table>
     <p style="margin:24px 0;">${btn("View My Bookings", `${APP_URL}/dashboard/member/confirmed-booking`)}</p>`
  );

  return send({
    to: booking.userEmail,
    subject: `Booking confirmed — ${booking.courtName || "CourtNest"}`,
    html,
  });
}

// ─── Email: Booking request received (sent to user right after POST /bookings) ──
function sendBookingRequestEmail(to, name, details) {
  const slots = Array.isArray(details.slots) ? details.slots.join(", ") : "-";
  const amount = details.totalPrice != null
    ? `$${Number(details.totalPrice).toFixed(2)}`
    : "-";

  const html = layout(
    "Booking Request Received 🎾",
    `<p style="color:#374151;line-height:1.7;font-size:15px;">
       Hi <strong>${name || "there"}</strong>, we have received your court booking
       request. Our admin team will review it shortly and you will get another
       email once it is approved for payment.
     </p>
     <table style="width:100%;border-collapse:collapse;margin:18px 0;border-top:1px solid #eef0f2;">
       ${row("Court", details.courtName || "-")}
       ${row("Type", details.courtType || "-")}
       ${row("Date", details.date || "-")}
       ${row("Slots", slots)}
       ${row("Total Price", amount)}
       ${row("Status", "⏳ Pending admin review")}
     </table>
     <p style="color:#6b7280;font-size:13px;line-height:1.6;">
       You can track your booking status from your dashboard at any time.
     </p>
     <p style="margin:24px 0;">${btn("View My Bookings", `${APP_URL}/dashboard/member/pending-booking`)}</p>`
  );

  return send({
    to,
    subject: "Booking Request Received — CourtNest 🎾",
    html,
  });
}

// ─── Email: Booking approved — ready for payment (sent after admin PATCH approve) ─
function sendBookingApprovedEmail(to, name, details) {
  const slots = Array.isArray(details.slots) ? details.slots.join(", ") : "-";
  const amount = details.totalPrice != null
    ? `$${Number(details.totalPrice).toFixed(2)}`
    : "-";
  const payLink = `${APP_URL}/dashboard/member/payment/${details.bookingId}`;

  const html = layout(
    "Your Booking is Approved! ✅",
    `<p style="color:#374151;line-height:1.7;font-size:15px;">
       Hi <strong>${name || "there"}</strong>, great news! Your booking request has
       been reviewed and <strong style="color:#16a34a;">approved</strong>.
       Complete your payment below to lock in your court.
     </p>
     <table style="width:100%;border-collapse:collapse;margin:18px 0;border-top:1px solid #eef0f2;">
       ${row("Court", details.courtName || "-")}
       ${row("Type", details.courtType || "-")}
       ${row("Date", details.date || "-")}
       ${row("Slots", slots)}
       ${row("Amount Due", amount)}
       ${row("Status", "✅ Approved — awaiting payment")}
     </table>
     <p style="color:#6b7280;font-size:13px;line-height:1.6;">
       Your spot is reserved but not confirmed until payment is complete.
       Please pay before your booking date.
     </p>
     <p style="margin:24px 0;">${btn("Pay Now →", payLink)}</p>`
  );

  return send({
    to,
    subject: "Booking Approved — Complete Your Payment | CourtNest ✅",
    html,
  });
}

module.exports = {
  isConfigured,
  sendWelcomeEmail,
  sendBookingConfirmationEmail,
  sendBookingRequestEmail,
  sendBookingApprovedEmail,
};
