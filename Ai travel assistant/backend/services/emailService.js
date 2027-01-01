'use strict';

const nodemailer = require('nodemailer');
const { logger } = require('../config/logger');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PLACEHOLDER_USERS = new Set([
    'test@example.com',
    'your_email@gmail.com',
    'your_smtp_email@example.com',
    '@gmail.com'
]);

const PLACEHOLDER_PASSES = new Set([
    '123165489',
    'password',
    'your_password',
    'your_smtp_app_password'
]);

let transporterInstance = null;
let transporterSignature = null;

function isProductionEnv() {
    return process.env.NODE_ENV === 'production';
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function maskEmail(email) {
    const str = String(email || '').trim();
    const atIndex = str.indexOf('@');
    if (atIndex <= 1) return '***';
    return `${str.slice(0, 2)}***${str.slice(atIndex)}`;
}

/**
 * Read SMTP configuration exclusively from Express backend environment variables.
 */
function getSmtpConfig() {
    const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const port = parseInt(process.env.SMTP_PORT, 10) || 587;
    const user = (process.env.SMTP_USER || '').trim();
    const pass = (process.env.SMTP_PASS || '').trim();
    const fromEmail = (process.env.SMTP_FROM_EMAIL || user || 'noreply@aveora.travel').trim();
    const fromName = (process.env.SMTP_FROM_NAME || 'Aveora Travel Assistant').trim();
    const secure = port === 465;

    return {
        host,
        port,
        secure,
        user,
        pass,
        fromEmail,
        fromName,
        from: `"${fromName.replace(/"/g, '')}" <${fromEmail}>`
    };
}

/**
 * Helper to determine if real SMTP credentials are provided.
 */
function isSmtpConfigured() {
    const { host, port, user, pass } = getSmtpConfig();

    if (!host || !port || !user || !pass) return false;
    if (user.startsWith('@') || !user.includes('@') || PLACEHOLDER_USERS.has(user.toLowerCase())) {
        return false;
    }
    if (PLACEHOLDER_PASSES.has(pass) || pass.startsWith('your_')) {
        return false;
    }

    return true;
}

/**
 * Reset cached transporter (useful when env config changes in tests).
 */
function resetTransporter() {
    if (transporterInstance && typeof transporterInstance.close === 'function') {
        try {
            transporterInstance.close();
        } catch {
            // Ignore close errors
        }
    }
    transporterInstance = null;
    transporterSignature = null;
}

/**
 * Returns a reusable Nodemailer transporter with strict TLS validation.
 */
function getTransporter() {
    if (!isSmtpConfigured()) {
        return null;
    }

    const cfg = getSmtpConfig();
    const signature = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${cfg.fromEmail}`;

    if (!transporterInstance || transporterSignature !== signature) {
        resetTransporter();
        transporterInstance = nodemailer.createTransport({
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure,
            requireTLS: !cfg.secure && cfg.port === 587,
            pool: true,
            maxConnections: 5,
            maxMessages: 100,
            auth: {
                user: cfg.user,
                pass: cfg.pass
            },
            tls: {
                rejectUnauthorized: true,
                minVersion: 'TLSv1.2'
            },
            connectionTimeout: 8000,
            greetingTimeout: 8000,
            socketTimeout: 10000
        });
        transporterSignature = signature;
    }

    return transporterInstance;
}

/**
 * Verify SMTP server connectivity and authentication.
 * Never logs or returns SMTP_PASS.
 */
async function verifySmtpConnection() {
    const cfg = getSmtpConfig();
    const configured = isSmtpConfigured();

    if (!configured) {
        return {
            ok: false,
            configured: false,
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure,
            fromEmail: cfg.fromEmail,
            fromName: cfg.fromName,
            error: 'SMTP credentials are not configured (SMTP_USER / SMTP_PASS missing or placeholder).'
        };
    }

    try {
        const transporter = getTransporter();
        await transporter.verify();
        logger.info(
            { host: cfg.host, port: cfg.port, secure: cfg.secure, user: maskEmail(cfg.user) },
            '[Email Service] SMTP connection verified successfully'
        );
        return {
            ok: true,
            configured: true,
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure,
            fromEmail: cfg.fromEmail,
            fromName: cfg.fromName
        };
    } catch (err) {
        logger.error(
            { host: cfg.host, port: cfg.port, code: err.code, error: err.message },
            '[Email Service] SMTP connection verification failed'
        );
        return {
            ok: false,
            configured: true,
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure,
            fromEmail: cfg.fromEmail,
            fromName: cfg.fromName,
            code: err.code || null,
            error: err.message
        };
    }
}

/**
 * Return safe non-secret SMTP diagnostics for health checks / admin diagnostics.
 */
function getEmailDiagnostics() {
    const cfg = getSmtpConfig();
    return {
        configured: isSmtpConfigured(),
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        userConfigured: Boolean(cfg.user),
        userMasked: cfg.user ? maskEmail(cfg.user) : null,
        fromEmail: cfg.fromEmail,
        fromName: cfg.fromName,
        tlsRejectUnauthorized: true
    };
}

/**
 * Send mail with exponential backoff retry for transient network errors.
 * Does not retry permanent auth (535/EAUTH) or recipient (550/553) errors.
 */
async function sendMailWithRetry(transporter, mailOptions, maxRetries = 2) {
    let lastError = null;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await transporter.sendMail(mailOptions);
        } catch (err) {
            lastError = err;
            const code = String(err.code || '');
            const responseCode = Number(err.responseCode || 0);
            const isPermanent =
                code === 'EAUTH' ||
                responseCode === 535 ||
                responseCode === 550 ||
                responseCode === 553 ||
                responseCode === 554;

            if (isPermanent || attempt >= maxRetries) {
                throw err;
            }
            await new Promise((r) => setTimeout(r, 1000 * attempt));
        }
    }
    throw lastError;
}

/**
 * Centralized email dispatch.
 * Never logs OTP codes, passwords, or SMTP credentials.
 */
async function sendEmail({ to, subject, html, text, purpose = 'notification' }) {
    const recipient = typeof to === 'string' ? to.trim() : '';
    if (!recipient || !EMAIL_REGEX.test(recipient)) {
        return { success: false, error: 'Valid recipient email address is required.', code: 'INVALID_RECIPIENT' };
    }

    const cfg = getSmtpConfig();

    if (!isSmtpConfigured()) {
        if (isProductionEnv()) {
            logger.error({ to: maskEmail(recipient), purpose }, '[Email Service] SMTP is not configured in production.');
            return { success: false, error: 'SMTP delivery service is not configured on this server.', code: 'SMTP_NOT_CONFIGURED' };
        }

        logger.info({ to: maskEmail(recipient), purpose, subject }, '[Email Service] SMTP not configured in non-production; email dispatch simulated.');
        return { success: true, simulated: true };
    }

    try {
        const transporter = getTransporter();
        const mailOptions = {
            from: cfg.from,
            to: recipient,
            subject,
            ...(html ? { html } : {}),
            ...(text ? { text } : {})
        };

        const info = await sendMailWithRetry(transporter, mailOptions, 2);
        logger.info(
            {
                to: maskEmail(recipient),
                purpose,
                messageId: info?.messageId,
                accepted: Array.isArray(info?.accepted) ? info.accepted.length : 0
            },
            '[Email Service] Outbound email delivered successfully'
        );
        return {
            success: true,
            messageId: info?.messageId || null,
            accepted: info?.accepted || [],
            rejected: info?.rejected || []
        };
    } catch (err) {
        logger.warn(
            {
                to: maskEmail(recipient),
                purpose,
                code: err.code || null,
                responseCode: err.responseCode || null,
                error: err.message
            },
            '[Email Service] SMTP transmission error'
        );
        return {
            success: false,
            error: err.message,
            code: err.code || null,
            responseCode: err.responseCode || null
        };
    }
}

/**
 * Shared Aveora HTML email wrapper for consistent branding.
 */
function renderAveoraLayout({ title, subtitle, bodyHtml, footerNote }) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${escapeHtml(title)}</title>
    </head>
    <body style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
        <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;box-shadow:0 4px 18px rgba(15,23,42,0.06);">
            <div style="background:#080E0B;padding:26px 28px;text-align:center;border-bottom:2px solid #C8AD80;">
                <div style="font-size:12px;letter-spacing:0.24em;text-transform:uppercase;color:#C8AD80;font-weight:700;">AVEORA</div>
                <h1 style="margin:8px 0 0;font-size:20px;font-weight:700;color:#F3F1E9;">${escapeHtml(title)}</h1>
                ${subtitle ? `<p style="margin:6px 0 0;font-size:13px;color:#94a3b8;">${escapeHtml(subtitle)}</p>` : ''}
            </div>
            <div style="padding:28px;">
                ${bodyHtml}
            </div>
            <div style="background:#f8fafc;padding:16px 24px;text-align:center;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;line-height:1.5;">
                ${footerNote || 'Aveora AI Smart Travel Assistant • Automated Security & Travel Notification'}
            </div>
        </div>
    </body>
    </html>
    `;
}

/**
 * 1. Aveora-branded Password Reset OTP email (6-digit code, 5-minute expiry).
 */
async function sendPasswordResetOtpEmail({ user, otpCode, expiresInMinutes = 5 }) {
    if (!user || !user.email || !otpCode) {
        return { success: false, error: 'User email and OTP code are required.' };
    }

    const safeName = escapeHtml(user.name || 'Traveler');
    const safeOtp = escapeHtml(otpCode);
    const subject = 'Aveora Password Reset Verification Code';

    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.6;">
            We received a request to reset the password for your Aveora account. Use the single-use verification code below to continue:
        </p>
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:20px;text-align:center;margin:22px 0;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.16em;color:#64748b;margin-bottom:8px;">Verification Code</div>
            <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#080E0B;font-family:'Courier New',Courier,monospace;">${safeOtp}</div>
            <div style="font-size:12px;color:#64748b;margin-top:10px;">Expires in <strong>${Number(expiresInMinutes)} minutes</strong> • Single-use only</div>
        </div>
        <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">
            Never share this code with anyone. Aveora support will never ask you for your verification code. If you did not request a password reset, you can safely ignore this email.
        </p>
    `;

    const html = renderAveoraLayout({
        title: 'Password Reset Verification',
        subtitle: 'Account Security',
        bodyHtml
    });

    const text = `Hello ${user.name || 'Traveler'},\n\nYour Aveora password reset verification code is: ${otpCode}\nThis code expires in ${expiresInMinutes} minutes and can only be used once.\n\nIf you did not request this, please ignore this email.`;

    return sendEmail({
        to: user.email,
        subject,
        html,
        text,
        purpose: 'password_reset_otp'
    });
}

/**
 * 2. Aveora-branded Password Successfully Changed confirmation email.
 */
async function sendPasswordChangedEmail({ user, ipAddress = null }) {
    if (!user || !user.email) {
        return { success: false, error: 'User email is required.' };
    }

    const safeName = escapeHtml(user.name || 'Traveler');
    const changedAt = new Date().toUTCString();
    const subject = 'Aveora Security Alert: Your Password Was Changed';

    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.6;">
            Your Aveora account password has been successfully updated. All active sessions have been signed out for your protection.
        </p>
        <div style="background:#f8fafc;border-left:4px solid #15803d;border-radius:6px;padding:14px 16px;margin:18px 0;font-size:13px;color:#334155;">
            <div style="margin-bottom:4px;"><strong>Status:</strong> Password Updated</div>
            <div style="margin-bottom:4px;"><strong>Time:</strong> ${escapeHtml(changedAt)}</div>
            ${ipAddress ? `<div><strong>Request IP:</strong> ${escapeHtml(ipAddress)}</div>` : ''}
        </div>
        <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">
            If you did not authorize this change, please contact Aveora Support immediately and secure your account.
        </p>
    `;

    const html = renderAveoraLayout({
        title: 'Password Successfully Changed',
        subtitle: 'Security Confirmation',
        bodyHtml
    });

    const text = `Hello ${user.name || 'Traveler'},\n\nYour Aveora account password was successfully changed on ${changedAt}. All active sessions have been signed out.\n\nIf you did not make this change, please contact Aveora Support immediately.`;

    return sendEmail({
        to: user.email,
        subject,
        html,
        text,
        purpose: 'password_changed'
    });
}

/**
 * 3. Aveora-branded Booking Confirmation email (SMS remains separate provider).
 */
async function sendBookingConfirmation({ user, booking }) {
    if (!user || !user.email || !booking) {
        return { success: false, error: 'User email and booking details are required.' };
    }

    const bookingRef = booking.booking_reference || `TIQ-BR-${booking.id}`;
    const passengerNames = Array.isArray(booking.passengers)
        ? booking.passengers.map((p) => (typeof p === 'string' ? p : p.name)).filter(Boolean).join(', ')
        : 'Confirmed Passenger';

    const serviceLabel = booking.train_number ? `#${booking.train_number}` : (booking.transport_type || 'Travel Service');
    const subject = `Aveora Booking Confirmed (${bookingRef})`;

    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${escapeHtml(user.name || 'Traveler')}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.6;">
            Your Aveora reservation has been confirmed. Here are your booking details:
        </p>
        <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:12px;padding:18px;margin-bottom:20px;font-size:13px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:10px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;">
                <span style="color:#64748b;font-weight:700;text-transform:uppercase;">Booking Reference</span>
                <strong style="color:#080E0B;font-family:monospace;">${escapeHtml(bookingRef)}</strong>
            </div>
            <div style="margin-bottom:6px;"><span style="color:#64748b;">Service:</span> <strong>${escapeHtml(serviceLabel)}</strong></div>
            <div style="margin-bottom:6px;"><span style="color:#64748b;">Route:</span> <strong>${escapeHtml(booking.source_station_code || booking.origin || 'Origin')} &rarr; ${escapeHtml(booking.destination_station_code || booking.destination || 'Destination')}</strong></div>
            <div style="margin-bottom:6px;"><span style="color:#64748b;">Class:</span> <strong>${escapeHtml(booking.travel_class || 'Standard')}</strong></div>
            <div style="margin-bottom:6px;"><span style="color:#64748b;">Travelers:</span> <strong>${escapeHtml(passengerNames || user.name || 'Traveler')} (${Number(booking.total_passengers || 1)})</strong></div>
            <div style="border-top:1px solid #e2e8f0;padding-top:10px;margin-top:10px;">
                <span style="color:#080E0B;font-weight:700;">Total Amount Paid:</span>
                <strong style="font-size:16px;color:#15803d;float:right;">₹${Number(booking.ticket_fare || booking.total_amount || 0).toLocaleString('en-IN')}</strong>
            </div>
        </div>
        <p style="font-size:12px;color:#64748b;line-height:1.5;margin:0;">
            Please carry a valid government-issued photo ID during your journey.
        </p>
    `;

    const html = renderAveoraLayout({
        title: 'Booking Confirmed',
        subtitle: `Reference ${bookingRef}`,
        bodyHtml
    });

    const text = `Aveora Booking Confirmed\nReference: ${bookingRef}\nService: ${serviceLabel}\nTotal Paid: INR ${Number(booking.ticket_fare || booking.total_amount || 0)}`;

    return sendEmail({
        to: user.email,
        subject,
        html,
        text,
        purpose: 'booking_confirmation'
    });
}

/**
 * 4. Aveora-branded Booking Cancellation email.
 */
async function sendBookingCancellationEmail({
    user,
    booking,
    refundAmount = 0,
    cancellationCharge = 0,
    reason = 'Cancelled by user'
}) {
    const recipient = (user && user.email) || (booking && booking.guestEmail);
    if (!recipient || !booking) {
        return { success: false, error: 'Recipient email and booking details are required.' };
    }

    const bookingRef = booking.booking_reference || booking.bookingReference || `TIQ-BR-${booking.id}`;
    const subject = `Aveora Booking Cancelled (${bookingRef})`;
    const refundNum = Number(refundAmount || 0);
    const chargeNum = Number(cancellationCharge || 0);

    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${escapeHtml((user && user.name) || booking.guestName || 'Traveler')}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.6;">
            Your Aveora booking <strong>${escapeHtml(bookingRef)}</strong> has been cancelled.
        </p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:18px 0;font-size:13px;color:#334155;">
            <div style="margin-bottom:6px;"><strong>Booking Reference:</strong> ${escapeHtml(bookingRef)}</div>
            <div style="margin-bottom:6px;"><strong>Status:</strong> Cancelled</div>
            <div style="margin-bottom:6px;"><strong>Reason:</strong> ${escapeHtml(reason)}</div>
            ${refundNum > 0 ? `<div style="margin-bottom:6px;"><strong>Refund Initiated:</strong> <span style="color:#15803d;font-weight:700;">₹${refundNum.toLocaleString('en-IN')}</span></div>` : ''}
            ${chargeNum > 0 ? `<div><strong>Cancellation Fee:</strong> ₹${chargeNum.toLocaleString('en-IN')}</div>` : ''}
        </div>
        <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
            ${refundNum > 0 ? 'Eligible refunds are processed to your original payment method or Aveora Wallet according to the applicable policy.' : 'No payment refund was required for this cancellation.'}
        </p>
    `;

    const html = renderAveoraLayout({
        title: 'Booking Cancelled',
        subtitle: `Reference ${bookingRef}`,
        bodyHtml
    });

    const text = `Your Aveora booking ${bookingRef} has been cancelled. Reason: ${reason}.${refundNum > 0 ? ` Refund initiated: INR ${refundNum}.` : ''}`;

    return sendEmail({
        to: recipient,
        subject,
        html,
        text,
        purpose: 'booking_cancellation'
    });
}

/**
 * Legacy password reset link email (kept for backward compatibility if needed).
 */
async function sendPasswordResetEmail({ user, resetToken }) {
    if (!user || !user.email) return { success: false, error: 'User email is required.' };

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}&email=${encodeURIComponent(user.email)}`;

    const subject = 'Aveora Password Reset Request';
    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${escapeHtml(user.name || 'Traveler')}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.6;">
            We received a request to reset your password for your Aveora account. Click the button below to choose a new password:
        </p>
        <div style="text-align:center;margin:24px 0;">
            <a href="${resetUrl}" style="background:#080E0B;color:#F3F1E9;padding:12px 24px;text-decoration:none;border-radius:8px;font-weight:700;display:inline-block;">Reset Password</a>
        </div>
        <p style="color:#64748b;font-size:13px;">This link will expire in 15 minutes. If you did not make this request, you can safely ignore this email.</p>
    `;

    const html = renderAveoraLayout({
        title: 'Password Reset Request',
        subtitle: 'Account Security',
        bodyHtml
    });

    return sendEmail({
        to: user.email,
        subject,
        html,
        purpose: 'password_reset'
    });
}

/**
 * Send payment receipt email.
 */
async function sendPaymentNotification({ user, booking, transaction }) {
    if (!user || !user.email) return { success: false, error: 'User email is required.' };

    const amount = transaction.amount || booking.ticket_fare;
    const subject = `Aveora Payment Receipt: ₹${amount}`;
    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Dear <strong>${escapeHtml(user.name || 'Traveler')}</strong>,</p>
        <p style="margin:0 0 14px;font-size:14px;color:#475569;">Your payment of <strong>₹${escapeHtml(amount)}</strong> has been successfully processed.</p>
        <p style="margin:4px 0;font-size:13px;"><strong>Transaction ID:</strong> ${escapeHtml(transaction.transaction_id || transaction.id)}</p>
        <p style="margin:4px 0;font-size:13px;"><strong>Booking Reference:</strong> ${escapeHtml(booking.booking_reference)}</p>
    `;

    const html = renderAveoraLayout({
        title: 'Payment Confirmation',
        subtitle: `Reference ${booking.booking_reference}`,
        bodyHtml
    });

    return sendEmail({
        to: user.email,
        subject,
        html,
        purpose: 'payment_receipt'
    });
}

/**
 * Send hotel stay confirmation & itemized tax invoice email.
 */
async function sendHotelInvoiceEmail({ user, reservation }) {
    const recipient = (reservation && reservation.guestEmail) || (user && user.email);
    if (!recipient) return { success: false, sent: false, reason: 'No recipient email' };

    const refCode = reservation.bookingReference || reservation.id;
    const pricing = reservation.pricing || {};
    const baseTotal = Number(pricing.baseTotal || 0);
    const mealsTotal = Number(pricing.mealsTotal || 0);
    const discount = Number(pricing.discount || 0);
    const taxes = Number(pricing.taxes || 0);
    const grandTotal = Number(pricing.grandTotal || 0);

    const subject = `Aveora Stay Invoice & Confirmation: ${reservation.hotelName} (${refCode})`;
    const bodyHtml = `
        <p style="margin-top:0;">Dear <strong>${escapeHtml(reservation.guestName || user?.name || 'Traveler')}</strong>,</p>
        <p style="color:#475569;font-size:14px;">Your stay reservation at <strong>${escapeHtml(reservation.hotelName)}</strong> (${escapeHtml(reservation.city || 'India')}) is <strong>${escapeHtml(reservation.status)}</strong>.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:18px 0;font-size:13px;">
            <p style="margin:4px 0;"><strong>Booking Reference:</strong> ${escapeHtml(refCode)}</p>
            <p style="margin:4px 0;"><strong>Room Category:</strong> ${escapeHtml(reservation.roomType)} (${Number(reservation.unitsCount || 1)} unit, ${Number(reservation.guestsCount || 1)} guest)</p>
            <p style="margin:4px 0;"><strong>Check-In:</strong> ${escapeHtml(reservation.checkInDate)} &nbsp;|&nbsp; <strong>Check-Out:</strong> ${escapeHtml(reservation.checkOutDate)} (${Number(reservation.nights)} night/s)</p>
            <p style="margin:4px 0;"><strong>Meal Plan:</strong> ${escapeHtml(reservation.mealPlan || 'Room Only')}</p>
            <p style="margin:4px 0;"><strong>Payment Mode:</strong> ${escapeHtml(reservation.paymentMethod || 'Pay at Property')} (${escapeHtml(reservation.paymentStatus)})</p>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
            <thead>
                <tr style="background:#f1f5f9;">
                    <th style="padding:10px;text-align:left;border-bottom:1px solid #e2e8f0;">Invoice Item</th>
                    <th style="padding:10px;text-align:right;border-bottom:1px solid #e2e8f0;">Amount</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td style="padding:10px;border-bottom:1px solid #e2e8f0;">Base Room Charges (${Number(reservation.nights)} night/s)</td>
                    <td style="padding:10px;text-align:right;border-bottom:1px solid #e2e8f0;">₹${baseTotal.toLocaleString('en-IN')}</td>
                </tr>
                ${mealsTotal > 0 ? `<tr><td style="padding:10px;border-bottom:1px solid #e2e8f0;">Meal Plan</td><td style="padding:10px;text-align:right;border-bottom:1px solid #e2e8f0;">₹${mealsTotal.toLocaleString('en-IN')}</td></tr>` : ''}
                ${discount > 0 ? `<tr><td style="padding:10px;border-bottom:1px solid #e2e8f0;">Promo Discount ${pricing.promoCode ? `(${escapeHtml(pricing.promoCode)})` : ''}</td><td style="padding:10px;text-align:right;color:#15803d;border-bottom:1px solid #e2e8f0;">-₹${discount.toLocaleString('en-IN')}</td></tr>` : ''}
                <tr>
                    <td style="padding:10px;border-bottom:1px solid #e2e8f0;">GST (12%)</td>
                    <td style="padding:10px;text-align:right;border-bottom:1px solid #e2e8f0;">₹${taxes.toLocaleString('en-IN')}</td>
                </tr>
                <tr style="background:#080E0B;color:#F3F1E9;font-weight:700;">
                    <td style="padding:12px 10px;">Grand Total</td>
                    <td style="padding:12px 10px;text-align:right;color:#C8AD80;">₹${grandTotal.toLocaleString('en-IN')}</td>
                </tr>
            </tbody>
        </table>
        <p style="font-size:12px;color:#64748b;margin-top:18px;">
            Check-In Token: <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;">${escapeHtml(reservation.qrCheckInCode)}</code>
        </p>
    `;

    const html = renderAveoraLayout({
        title: 'Stay Confirmation & Tax Invoice',
        subtitle: reservation.hotelName,
        bodyHtml
    });

    return sendEmail({
        to: recipient,
        subject,
        html,
        purpose: 'hotel_invoice'
    });
}

module.exports = {
    sendEmail,
    sendPasswordResetOtpEmail,
    sendPasswordChangedEmail,
    sendBookingConfirmation,
    sendBookingCancellationEmail,
    sendPasswordResetEmail,
    sendPaymentNotification,
    sendHotelInvoiceEmail,
    isSmtpConfigured,
    getSmtpConfig,
    getTransporter,
    resetTransporter,
    verifySmtpConnection,
    getEmailDiagnostics
};
