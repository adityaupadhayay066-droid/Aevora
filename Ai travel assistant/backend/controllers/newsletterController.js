const crypto = require('crypto');
const { Op } = require('sequelize');
const { NewsletterSubscriber } = require('../models');
const { sendEmail, isSmtpConfigured } = require('../services/emailService');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

exports.subscribe = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const existing = await NewsletterSubscriber.findOne({ where: { email } });
    if (existing) {
      if (existing.status === 'subscribed') {
        return res.status(200).json({
          alreadySubscribed: true,
          message: 'This email is already subscribed to Aveora Travel Updates.',
          status: existing.status,
        });
      }

      existing.status = 'subscribed';
      existing.subscribed_at = new Date();
      existing.unsubscribed_at = null;
      await existing.save();

      return res.status(200).json({
        resubscribed: true,
        message: 'Welcome back. Your subscription to Aveora Travel Updates is active again.',
        status: existing.status,
      });
    }

    const subscriber = await NewsletterSubscriber.create({
      email,
      status: 'subscribed',
      unsubscribe_token: crypto.randomBytes(24).toString('hex'),
      subscribed_at: new Date(),
    });

    res.status(201).json({
      message: 'You are subscribed to Aveora Travel Updates.',
      status: subscriber.status,
    });
  } catch (error) {
    console.error('[Newsletter] Subscribe error:', error);
    res.status(500).json({ message: 'Unable to process subscription right now.' });
  }
};

exports.unsubscribe = async (req, res) => {
  try {
    const token = String(req.params.token || req.body?.token || '').trim();
    const email = normalizeEmail(req.body?.email);

    if (!token && !email) {
      return res.status(400).json({ message: 'Email address or unsubscribe token is required.' });
    }

    const where = token ? { unsubscribe_token: token } : { email };
    const subscriber = await NewsletterSubscriber.findOne({ where });
    if (!subscriber) {
      return res.status(404).json({ message: 'Subscription record not found.' });
    }

    if (subscriber.status === 'unsubscribed') {
      return res.status(200).json({
        alreadyUnsubscribed: true,
        message: 'This email is already unsubscribed.',
      });
    }

    subscriber.status = 'unsubscribed';
    subscriber.unsubscribed_at = new Date();
    await subscriber.save();

    res.json({ message: 'You have been unsubscribed from Aveora Travel Updates.' });
  } catch (error) {
    console.error('[Newsletter] Unsubscribe error:', error);
    res.status(500).json({ message: 'Unable to process unsubscribe request.' });
  }
};

exports.getSubscribers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const offset = (page - 1) * limit;
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const where = {};
    if (status === 'subscribed' || status === 'unsubscribed') {
      where.status = status;
    }
    if (search) {
      where.email = { [Op.iLike]: `%${search}%` };
    }

    const [{ count, rows }, subscribedCount, unsubscribedCount] = await Promise.all([
      NewsletterSubscriber.findAndCountAll({
        where,
        attributes: ['id', 'email', 'status', 'subscribed_at', 'unsubscribed_at', 'created_at'],
        order: [['subscribed_at', 'DESC']],
        limit,
        offset,
      }),
      NewsletterSubscriber.count({ where: { status: 'subscribed' } }),
      NewsletterSubscriber.count({ where: { status: 'unsubscribed' } }),
    ]);

    res.json({
      subscribers: rows,
      total: count,
      subscribedCount,
      unsubscribedCount,
      page,
      totalPages: Math.max(1, Math.ceil(count / limit)),
      smtpConfigured: isSmtpConfigured(),
    });
  } catch (error) {
    console.error('[Admin Newsletter] Error fetching subscribers:', error);
    res.status(500).json({ message: 'Failed to load newsletter subscribers.' });
  }
};

exports.updateSubscriberStatus = async (req, res) => {
  try {
    const subscriber = await NewsletterSubscriber.findByPk(req.params.id);
    if (!subscriber) {
      return res.status(404).json({ message: 'Subscriber not found.' });
    }
    const nextStatus =
      req.body?.status === 'subscribed' || req.body?.status === 'unsubscribed'
        ? req.body.status
        : subscriber.status === 'subscribed'
        ? 'unsubscribed'
        : 'subscribed';

    subscriber.status = nextStatus;
    if (nextStatus === 'unsubscribed') {
      subscriber.unsubscribed_at = new Date();
    } else {
      subscriber.subscribed_at = new Date();
      subscriber.unsubscribed_at = null;
    }
    await subscriber.save();

    res.json({ message: `Subscriber marked as ${nextStatus}.`, subscriber });
  } catch (error) {
    console.error('[Admin Newsletter] Status update error:', error);
    res.status(500).json({ message: 'Failed to update subscriber status.' });
  }
};

exports.deleteSubscriber = async (req, res) => {
  try {
    const subscriber = await NewsletterSubscriber.findByPk(req.params.id);
    if (!subscriber) {
      return res.status(404).json({ message: 'Subscriber not found.' });
    }
    await subscriber.destroy();
    res.json({ message: 'Subscriber removed.' });
  } catch (error) {
    console.error('[Admin Newsletter] Delete error:', error);
    res.status(500).json({ message: 'Failed to delete subscriber.' });
  }
};

exports.exportSubscribersCsv = async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
    const where = {};
    if (status === 'subscribed' || status === 'unsubscribed') {
      where.status = status;
    }

    const subscribers = await NewsletterSubscriber.findAll({
      where,
      attributes: ['email', 'status', 'subscribed_at', 'unsubscribed_at'],
      order: [['subscribed_at', 'DESC']],
    });

    const header = 'email,status,subscribed_at,unsubscribed_at';
    const lines = subscribers.map((s) =>
      [
        escapeCsvCell(s.email),
        escapeCsvCell(s.status),
        escapeCsvCell(s.subscribed_at ? new Date(s.subscribed_at).toISOString() : ''),
        escapeCsvCell(s.unsubscribed_at ? new Date(s.unsubscribed_at).toISOString() : ''),
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aveora-newsletter-subscribers.csv"');
    res.send([header, ...lines].join('\n'));
  } catch (error) {
    console.error('[Admin Newsletter] Export error:', error);
    res.status(500).json({ message: 'Failed to export subscribers.' });
  }
};

exports.sendNewsletter = async (req, res) => {
  try {
    if (!isSmtpConfigured()) {
      return res.status(503).json({
        message:
          'Outbound email delivery is not configured (SMTP_USER / SMTP_PASS are empty). Configure an SMTP provider such as Resend, SendGrid, Amazon SES, or Postmark in backend/.env before sending newsletters.',
      });
    }

    const subject = String(req.body?.subject || '').trim();
    const bodyText = String(req.body?.content || '').trim();
    if (!subject || !bodyText) {
      return res.status(400).json({ message: 'Newsletter subject and content are required.' });
    }

    const activeSubscribers = await NewsletterSubscriber.findAll({
      where: { status: 'subscribed' },
      attributes: ['email', 'unsubscribe_token'],
    });

    if (activeSubscribers.length === 0) {
      return res.status(400).json({ message: 'There are no active subscribers to send to.' });
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    let sentCount = 0;
    let failedCount = 0;

    for (const sub of activeSubscribers) {
      const unsubUrl = `${frontendUrl}/unsubscribe?token=${encodeURIComponent(sub.unsubscribe_token)}`;
      const result = await sendEmail({
        to: sub.email,
        subject,
        text: `${bodyText}\n\nUnsubscribe: ${unsubUrl}`,
        html: `
          <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; padding: 32px; background: #0B0D10; color: #F5F2EA; border: 1px solid #C6A76A;">
            <p style="font-family: sans-serif; font-size: 11px; letter-spacing: 0.25em; text-transform: uppercase; color: #C6A76A; margin-bottom: 16px;">AVEORA TRAVEL DISPATCH</p>
            <h1 style="font-size: 26px; font-weight: normal; margin: 0 0 16px;">${subject.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</h1>
            <div style="font-family: sans-serif; font-size: 15px; line-height: 1.7; color: #A5A8AD; white-space: pre-line;">${bodyText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
            <hr style="border: none; border-top: 1px solid rgba(198,167,106,0.25); margin: 28px 0;" />
            <p style="font-family: sans-serif; font-size: 12px; color: #A5A8AD;">
              You received this because you subscribed to Aveora Travel Updates.
              <a href="${unsubUrl}" style="color: #C6A76A;">Unsubscribe</a>
            </p>
          </div>
        `,
        purpose: 'newsletter_dispatch',
      });

      if (result?.success && !result?.simulated) {
        sentCount += 1;
      } else {
        failedCount += 1;
      }
    }

    if (sentCount === 0) {
      return res.status(502).json({
        message: 'Newsletter delivery failed for all recipients. Verify your SMTP credentials.',
        sentCount,
        failedCount,
      });
    }

    res.json({
      message: `Newsletter delivered to ${sentCount} subscriber(s)${failedCount > 0 ? ` (${failedCount} failed)` : ''}.`,
      sentCount,
      failedCount,
    });
  } catch (error) {
    console.error('[Admin Newsletter] Send error:', error);
    res.status(500).json({ message: 'Failed to dispatch newsletter.' });
  }
};
