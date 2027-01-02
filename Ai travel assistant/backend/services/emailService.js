'use strict';

const { logger } = require('../config/logger');

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PLACEHOLDER_VALUES = new Set([
    '',
    'your_brevo_api_key',
    'your_brevo_sender_email',
    'test@example.com',
    'your_email@gmail.com'
]);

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
 * Read Brevo API configuration exclusively from Express backend environment variables.
 */
function getBrevoConfig() {
    const apiKey = (process.env.BREVO_API_KEY || '').trim();
    const senderEmail = (process.env.BREVO_SENDER_EMAIL || '').trim();
    const senderName = (process.env.BREVO_SENDER_NAME || 'Aveora Travel Assistant').trim();

    return {
        apiUrl: BREVO_API_URL,
        apiKey,
        senderEmail,
        senderName
    };
}

/**
 * Verify that Brevo API key and verified sender email are configured.
 */
function isBrevoConfigured() {
    const { apiKey, senderEmail } = getBrevoConfig();
    if (!apiKey || !senderEmail) return false;
    if (PLACEHOLDER_VALUES.has(apiKey) || apiKey.startsWith('your_')) return false;
    if (PLACEHOLDER_VALUES.has(senderEmail.toLowerCase()) || !EMAIL_REGEX.test(senderEmail)) return false;
    return true;
}

/**
 * Return safe non-secret diagnostics for health checks.
 */
function getEmailDiagnostics() {
    const cfg = getBrevoConfig();
    return {
        provider: 'brevo_api',
        endpoint: BREVO_API_URL,
        configured: isBrevoConfigured(),
        apiKeyConfigured: Boolean(cfg.apiKey),
        senderEmailValid: EMAIL_REGEX.test(cfg.senderEmail),
        senderEmailMasked: cfg.senderEmail ? maskEmail(cfg.senderEmail) : null,
        senderName: cfg.senderName
    };
}

/**
 * Verify Brevo configuration & sender validity without sending an email.
 */
async function verifyBrevoConfig() {
    const cfg = getBrevoConfig();
    if (!cfg.apiKey) {
        return { ok: false, configured: false, error: 'BREVO_API_KEY is not configured.' };
    }
    if (!cfg.senderEmail || !EMAIL_REGEX.test(cfg.senderEmail)) {
        return { ok: false, configured: false, error: 'BREVO_SENDER_EMAIL is missing or invalid.' };
    }
    return {
        ok: true,
        configured: true,
        provider: 'brevo_api',
        senderEmail: maskEmail(cfg.senderEmail),
        senderName: cfg.senderName
    };
}

/**
 * Send transactional email via Brevo REST API (POST https://api.brevo.com/v3/smtp/email).
 * Never logs API keys or OTP codes.
 * Reports API acceptance (`acceptedByApi: true`, `messageId`) without claiming inbox delivery.
 */
async function sendEmail({ to, toName, subject, html, text, purpose = 'notification' }) {
    const recipient = typeof to === 'string' ? to.trim() : '';
    if (!recipient || !EMAIL_REGEX.test(recipient)) {
        return {
            success: false,
            error: 'Valid recipient email address is required.',
            code: 'INVALID_RECIPIENT'
        };
    }

    const cfg = getBrevoConfig();

    if (!isBrevoConfigured()) {
        if (isProductionEnv()) {
            logger.error(
                { to: maskEmail(recipient), purpose },
                '[Brevo Email] Transactional email aborted: BREVO_API_KEY or BREVO_SENDER_EMAIL is not configured in production.'
            );
            return {
                success: false,
                error: 'Brevo email service is not configured on this server.',
                code: 'BREVO_NOT_CONFIGURED'
            };
        }

        logger.info(
            { to: maskEmail(recipient), purpose, subject },
            '[Brevo Email] Non-production environment without BREVO_API_KEY/BREVO_SENDER_EMAIL; email dispatch simulated.'
        );
        return {
            success: true,
            simulated: true,
            acceptedByApi: false,
            messageId: null
        };
    }

    const payload = {
        sender: {
            name: cfg.senderName,
            email: cfg.senderEmail
        },
        to: [
            {
                email: recipient,
                ...(toName ? { name: String(toName).trim() } : {})
            }
        ],
        subject: String(subject || 'Aveora Notification'),
        ...(html ? { htmlContent: html } : {}),
        ...(text ? { textContent: text } : {})
    };

    const maxAttempts = 2;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
            const response = await fetch(BREVO_API_URL, {
                method: 'POST',
                headers: {
                    'accept': 'application/json',
                    'content-type': 'application/json',
                    'api-key': cfg.apiKey
                },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                const status = response.status;
                const apiCode = data?.code || null;
                const apiMsg = data?.message || `Brevo API returned HTTP ${status}`;
                const isClientError = status >= 400 && status < 500;

                if (isClientError || attempt >= maxAttempts) {
                    logger.warn(
                        {
                            to: maskEmail(recipient),
                            purpose,
                            httpStatus: status,
                            code: apiCode,
                            error: apiMsg
                        },
                        '[Brevo Email] Brevo API request failed'
                    );
                    return {
                        success: false,
                        acceptedByApi: false,
                        httpStatus: status,
                        code: apiCode,
                        error: apiMsg
                    };
                }

                await new Promise((r) => setTimeout(r, 800 * attempt));
                continue;
            }

            const messageId = data?.messageId || null;
            logger.info(
                {
                    to: maskEmail(recipient),
                    purpose,
                    status: response.status,
                    messageId
                },
                '[Brevo Email] Request accepted by Brevo Transactional API (queued for delivery)'
            );

            return {
                success: true,
                acceptedByApi: true,
                status: 'accepted',
                messageId
            };
        } catch (err) {
            clearTimeout(timer);
            lastError = err;
            const isTimeout = err?.name === 'AbortError';
            const apiMsg = isTimeout ? 'Brevo API request timed out' : (err?.message || 'Brevo API network error');

            if (attempt >= maxAttempts) {
                logger.warn(
                    {
                        to: maskEmail(recipient),
                        purpose,
                        code: isTimeout ? 'ETIMEDOUT' : (err?.code || null),
                        error: apiMsg
                    },
                    '[Brevo Email] Brevo API request failed'
                );
                return {
                    success: false,
                    acceptedByApi: false,
                    httpStatus: null,
                    code: isTimeout ? 'ETIMEDOUT' : (err?.code || null),
                    error: apiMsg
                };
            }

            await new Promise((r) => setTimeout(r, 800 * attempt));
        }
    }

    return {
        success: false,
        acceptedByApi: false,
        error: lastError?.message || 'Brevo API request failed'
    };
}

/**
 * Shared Aveora midnight/charcoal & champagne-gold HTML email layout.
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
    <body style="margin:0;padding:24px 12px;background:#0b111a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
        <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;box-shadow:0 8px 28px rgba(5,8,13,0.28);">
            <div style="background:#080E0B;padding:26px 28px;text-align:center;border-bottom:2px solid #C7AD85;">
                <div style="font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#C7AD85;font-weight:700;">AVEORA</div>
                <h1 style="margin:8px 0 0;font-size:20px;font-weight:700;color:#F3F1E9;">${escapeHtml(title)}</h1>
                ${subtitle ? `<p style="margin:6px 0 0;font-size:13px;color:#94a3b8;">${escapeHtml(subtitle)}</p>` : ''}
            </div>
            <div style="padding:28px;">
                ${bodyHtml}
            </div>
            <div style="background:#f8fafc;padding:16px 24px;text-align:center;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;line-height:1.5;">
                ${footerNote || 'Aveora AI Smart Travel Assistant • Automated Transactional Notification'}
            </div>
        </div>
    </body>
    </html>
    `;
}

/**
 * 1. Password Reset OTP Email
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
            We received a request to reset the password for your Aveora account. Enter this single-use verification code to continue:
        </p>
        <div style="background:#080E0B;border:1px solid #C7AD85;border-radius:10px;padding:22px;text-align:center;margin:22px 0;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.2em;color:#C7AD85;margin-bottom:8px;">Password Reset OTP</div>
            <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#F3F1E9;font-family:'Courier New',Courier,monospace;">${safeOtp}</div>
            <div style="font-size:12px;color:#94a3b8;margin-top:10px;">Expires in <strong>${Number(expiresInMinutes)} minutes</strong> • Single-use only</div>
        </div>
        <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">
            Never share this code with anyone. If you did not request a password reset, you can safely ignore this email.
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
        toName: user.name,
        subject,
        html,
        text,
        purpose: 'password_reset_otp'
    });
}

/**
 * 2. Password Successfully Changed Email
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
            Your Aveora account password has been successfully changed. All active sessions have been signed out for your security.
        </p>
        <div style="background:#f8fafc;border-left:4px solid #15803d;border-radius:6px;padding:14px 16px;margin:18px 0;font-size:13px;color:#334155;">
            <div style="margin-bottom:4px;"><strong>Status:</strong> Password Updated</div>
            <div style="margin-bottom:4px;"><strong>Time:</strong> ${escapeHtml(changedAt)}</div>
            ${ipAddress ? `<div><strong>Request IP:</strong> ${escapeHtml(ipAddress)}</div>` : ''}
        </div>
        <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">
            If you did not authorize this change, please contact Aveora Support immediately.
        </p>
    `;

    const html = renderAveoraLayout({
        title: 'Password Successfully Changed',
        subtitle: 'Security Confirmation',
        bodyHtml
    });

    const text = `Hello ${user.name || 'Traveler'},\n\nYour Aveora password was changed on ${changedAt}. All active sessions have been signed out.`;

    return sendEmail({
        to: user.email,
        toName: user.name,
        subject,
        html,
        text,
        purpose: 'password_changed'
    });
}

/**
 * 3. Booking Email Verification OTP
 */
async function sendBookingVerificationOtpEmail({ user, booking, otpCode, expiresInMinutes = 5 }) {
    if (!user || !user.email || !booking || !otpCode) {
        return { success: false, error: 'User email, booking, and OTP code are required.' };
    }

    const safeName = escapeHtml(user.name || 'Traveler');
    const safeOtp = escapeHtml(otpCode);
    const bookingRef = escapeHtml(booking.booking_reference || `TIQ-BR-${booking.id}`);
    const routeLabel = `${escapeHtml(booking.source_station_code || 'Origin')} → ${escapeHtml(booking.destination_station_code || 'Destination')}`;
    const subject = `Aveora Booking Verification Code (${bookingRef})`;

    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.6;">
            Please verify your booking <strong>${bookingRef}</strong> (${routeLabel}) before completing payment:
        </p>
        <div style="background:#080E0B;border:1px solid #C7AD85;border-radius:10px;padding:22px;text-align:center;margin:22px 0;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.2em;color:#C7AD85;margin-bottom:8px;">Booking Verification OTP</div>
            <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#F3F1E9;font-family:'Courier New',Courier,monospace;">${safeOtp}</div>
            <div style="font-size:12px;color:#94a3b8;margin-top:10px;">Expires in <strong>${Number(expiresInMinutes)} minutes</strong> • Bound to ${bookingRef}</div>
        </div>
        <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">
            This verification confirms your registered email for this reservation. Never share this code with anyone.
        </p>
    `;

    const html = renderAveoraLayout({
        title: 'Booking Verification',
        subtitle: `Reference ${bookingRef}`,
        bodyHtml
    });

    const text = `Hello ${user.name || 'Traveler'},\n\nYour verification code for Aveora booking ${booking.booking_reference} is: ${otpCode}\nThis code expires in ${expiresInMinutes} minutes.`;

    return sendEmail({
        to: user.email,
        toName: user.name,
        subject,
        html,
        text,
        purpose: 'booking_verify_otp'
    });
}

/**
 * 4. Booking Confirmation Email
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
            Your Aveora reservation has been confirmed. Here are your e-ticket details:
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
        toName: user.name,
        subject,
        html,
        text,
        purpose: 'booking_confirmation'
    });
}

/**
 * 5. Booking Cancellation Email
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
            ${refundNum > 0 ? 'Eligible refunds are processed to your original payment method or Aveora Wallet.' : 'No payment refund was required for this cancellation.'}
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
        toName: user?.name || booking.guestName,
        subject,
        html,
        text,
        purpose: 'booking_cancellation'
    });
}

async function sendPasswordResetEmail({ user, resetToken }) {
    if (!user || !user.email) return { success: false, error: 'User email is required.' };

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}&email=${encodeURIComponent(user.email)}`;
    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${escapeHtml(user.name || 'Traveler')}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;">Click below to reset your Aveora password:</p>
        <div style="text-align:center;margin:24px 0;">
            <a href="${resetUrl}" style="background:#080E0B;color:#F3F1E9;padding:12px 24px;text-decoration:none;border-radius:8px;font-weight:700;display:inline-block;">Reset Password</a>
        </div>
    `;

    return sendEmail({
        to: user.email,
        toName: user.name,
        subject: 'Aveora Password Reset Request',
        html: renderAveoraLayout({ title: 'Password Reset Request', subtitle: 'Account Security', bodyHtml }),
        purpose: 'password_reset'
    });
}

async function sendPaymentNotification({ user, booking, transaction }) {
    if (!user || !user.email) return { success: false, error: 'User email is required.' };
    const amount = transaction.amount || booking.ticket_fare;
    const bodyHtml = `
        <p style="margin:0 0 14px;font-size:15px;">Dear <strong>${escapeHtml(user.name || 'Traveler')}</strong>,</p>
        <p style="margin:0 0 14px;font-size:14px;color:#475569;">Your payment of <strong>₹${escapeHtml(amount)}</strong> has been processed.</p>
        <p style="margin:4px 0;font-size:13px;"><strong>Transaction ID:</strong> ${escapeHtml(transaction.transaction_id || transaction.id)}</p>
        <p style="margin:4px 0;font-size:13px;"><strong>Booking Reference:</strong> ${escapeHtml(booking.booking_reference)}</p>
    `;

    return sendEmail({
        to: user.email,
        toName: user.name,
        subject: `Aveora Payment Receipt: ₹${amount}`,
        html: renderAveoraLayout({ title: 'Payment Confirmation', subtitle: `Reference ${booking.booking_reference}`, bodyHtml }),
        purpose: 'payment_receipt'
    });
}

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

    const bodyHtml = `
        <p style="margin-top:0;">Dear <strong>${escapeHtml(reservation.guestName || user?.name || 'Traveler')}</strong>,</p>
        <p style="color:#475569;font-size:14px;">Your stay reservation at <strong>${escapeHtml(reservation.hotelName)}</strong> (${escapeHtml(reservation.city || 'India')}) is <strong>${escapeHtml(reservation.status)}</strong>.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:18px 0;font-size:13px;">
            <p style="margin:4px 0;"><strong>Booking Reference:</strong> ${escapeHtml(refCode)}</p>
            <p style="margin:4px 0;"><strong>Room Category:</strong> ${escapeHtml(reservation.roomType)} (${Number(reservation.unitsCount || 1)} unit, ${Number(reservation.guestsCount || 1)} guest)</p>
            <p style="margin:4px 0;"><strong>Check-In:</strong> ${escapeHtml(reservation.checkInDate)} &nbsp;|&nbsp; <strong>Check-Out:</strong> ${escapeHtml(reservation.checkOutDate)} (${Number(reservation.nights)} night/s)</p>
            <p style="margin:4px 0;"><strong>Meal Plan:</strong> ${escapeHtml(reservation.mealPlan || 'Room Only')}</p>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
            <tbody>
                <tr><td style="padding:10px;border-bottom:1px solid #e2e8f0;">Base Room Charges</td><td style="padding:10px;text-align:right;border-bottom:1px solid #e2e8f0;">₹${baseTotal.toLocaleString('en-IN')}</td></tr>
                ${mealsTotal > 0 ? `<tr><td style="padding:10px;border-bottom:1px solid #e2e8f0;">Meal Plan</td><td style="padding:10px;text-align:right;border-bottom:1px solid #e2e8f0;">₹${mealsTotal.toLocaleString('en-IN')}</td></tr>` : ''}
                ${discount > 0 ? `<tr><td style="padding:10px;border-bottom:1px solid #e2e8f0;">Promo Discount</td><td style="padding:10px;text-align:right;color:#15803d;border-bottom:1px solid #e2e8f0;">-₹${discount.toLocaleString('en-IN')}</td></tr>` : ''}
                <tr><td style="padding:10px;border-bottom:1px solid #e2e8f0;">GST (12%)</td><td style="padding:10px;text-align:right;border-bottom:1px solid #e2e8f0;">₹${taxes.toLocaleString('en-IN')}</td></tr>
                <tr style="background:#080E0B;color:#F3F1E9;font-weight:700;"><td style="padding:12px 10px;">Grand Total</td><td style="padding:12px 10px;text-align:right;color:#C7AD85;">₹${grandTotal.toLocaleString('en-IN')}</td></tr>
            </tbody>
        </table>
    `;

    return sendEmail({
        to: recipient,
        toName: reservation.guestName || user?.name,
        subject: `Aveora Stay Invoice & Confirmation: ${reservation.hotelName} (${refCode})`,
        html: renderAveoraLayout({ title: 'Stay Confirmation & Tax Invoice', subtitle: reservation.hotelName, bodyHtml }),
        purpose: 'hotel_invoice'
    });
}

module.exports = {
    BREVO_API_URL,
    sendEmail,
    sendPasswordResetOtpEmail,
    sendPasswordChangedEmail,
    sendBookingVerificationOtpEmail,
    sendBookingConfirmation,
    sendBookingCancellationEmail,
    sendPasswordResetEmail,
    sendPaymentNotification,
    sendHotelInvoiceEmail,
    isBrevoConfigured,
    isSmtpConfigured: isBrevoConfigured,
    getBrevoConfig,
    verifyBrevoConfig,
    getEmailDiagnostics,
    maskEmail
};
