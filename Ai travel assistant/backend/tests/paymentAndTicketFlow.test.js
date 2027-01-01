'use strict';

require('dotenv').config();
const assert = require('assert');
const crypto = require('crypto');
const {
  sequelize, User, Trip, Booking, Wallet, WalletTransaction, Transaction, ProcessedWebhookEvent
} = require('../models');
const {
  createOrder,
  createTransaction,
  handlePaymentWebhook,
  getReceiptPDF,
  resendTicketEmail,
} = require('../controllers/paymentController');
const { payBookingWithWallet } = require('../controllers/walletController');
const { generateBookingReference } = require('../services/bookingLifecycleService');

function createMockRes() {
  return {
    statusCode: 200,
    data: null,
    headers: {},
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.data = payload; return this; },
    send(payload) { this.data = payload; return this; },
  };
}

async function run() {
  console.log('\n================================================================');
  console.log('Aveora Payment, Wallet, Webhook & PDF Ticket Gating Suite');
  console.log('================================================================\n');

  await sequelize.authenticate();
  await sequelize.sync({ alter: false });

  const createdUserIds = [];
  const createdBookingIds = [];
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  FAIL: ${name}\n     -> ${err.message}`);
      failed++;
    }
  }

  try {
    const ts = Date.now();
    const user = await User.create({
      name: 'Payment Flow Tester',
      email: `pay_flow_${ts}@example.com`,
      password: 'StrongPassword#123',
      role: 'user',
      account_status: 'active',
      email_verified: true,
    });
    createdUserIds.push(user.id);

    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const trip = await Trip.create({
      user_id: user.id,
      source: 'NDLS',
      destination: 'BSB',
      departure_date: futureDate,
      travel_mode: 'Train',
      predicted_price: 1637,
      predicted_time: 8,
    });

    const booking = await Booking.create({
      trip_id: trip.id,
      user_id: user.id,
      booking_reference: generateBookingReference(),
      source_station_code: 'NDLS',
      destination_station_code: 'BSB',
      train_number: '12560',
      travel_class: '3A',
      ticket_fare: 1637,
      journey_date: futureDate,
      transport_type: 'Train',
      booking_status: 'Pending',
      payment_status: 'Unpaid',
      expires_at: new Date(Date.now() + 15 * 60000),
    });
    createdBookingIds.push(booking.id);

    await test('1. PDF ticket & resend email are blocked while booking is Unpaid/Pending', async () => {
      const pdfRes = createMockRes();
      await getReceiptPDF({ params: { bookingId: booking.id }, query: {}, user }, pdfRes);
      assert.strictEqual(pdfRes.statusCode, 403);

      const resendRes = createMockRes();
      await resendTicketEmail({ params: { bookingId: booking.id }, user }, resendRes);
      assert.strictEqual(resendRes.statusCode, 400);
    });

    await test('2. Wallet rejects insufficient balance without modifying balance or booking', async () => {
      await Wallet.create({ user_id: user.id, balance: 500, status: 'ACTIVE' });
      const res = createMockRes();
      await payBookingWithWallet({ body: { booking_id: booking.id }, user }, res);
      assert.strictEqual(res.statusCode, 400);
      assert.ok(res.data.message.toLowerCase().includes('insufficient'));

      const w = await Wallet.findOne({ where: { user_id: user.id } });
      assert.strictEqual(Number(w.balance), 500);
      const b = await Booking.findByPk(booking.id);
      assert.strictEqual(b.payment_status, 'Unpaid');
    });

    await test('3. Forged Razorpay signature is rejected in createTransaction', async () => {
      const orderRes = createMockRes();
      await createOrder({ body: { booking_id: booking.id }, user }, orderRes);
      assert.strictEqual(orderRes.statusCode, 200);
      const orderId = orderRes.data.order_id;
      assert.ok(orderId);

      const prevSecret = process.env.RAZORPAY_KEY_SECRET;
      process.env.RAZORPAY_KEY_SECRET = 'test_rzp_secret_for_unit_test';
      try {
        const txRes = createMockRes();
        await createTransaction({
          body: {
            booking_id: booking.id,
            payment_method: 'Card',
            gateway_order_id: orderId,
            gateway_payment_id: `pay_forged_${ts}`,
            gateway_signature: 'invalid_signature_hex',
          },
          user,
        }, txRes);
        assert.strictEqual(txRes.statusCode, 400);
      } finally {
        if (prevSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = prevSecret;
      }
    });

    await test('4. Wallet atomic payment succeeds, confirms booking, and blocks duplicate deduction', async () => {
      await Wallet.update({ balance: 2500 }, { where: { user_id: user.id } });
      const res1 = createMockRes();
      await payBookingWithWallet({ body: { booking_id: booking.id }, user }, res1);
      assert.strictEqual(res1.statusCode, 200);
      assert.strictEqual(res1.data.success, true);

      const w = await Wallet.findOne({ where: { user_id: user.id } });
      assert.strictEqual(Number(w.balance), 863); // 2500 - 1637

      const b = await Booking.findByPk(booking.id);
      assert.strictEqual(b.booking_status, 'Confirmed');
      assert.strictEqual(b.payment_status, 'Paid');

      // Duplicate wallet payment attempt must be rejected
      const res2 = createMockRes();
      await payBookingWithWallet({ body: { booking_id: booking.id }, user }, res2);
      assert.strictEqual(res2.statusCode, 400);
      const wAfter = await Wallet.findOne({ where: { user_id: user.id } });
      assert.strictEqual(Number(wAfter.balance), 863);
    });

    await test('5. Confirmed + Paid booking allows HTML/PDF ticket access', async () => {
      const htmlRes = createMockRes();
      await getReceiptPDF({ params: { bookingId: booking.id }, query: { format: 'html' }, user }, htmlRes);
      assert.strictEqual(htmlRes.statusCode, 200);
      assert.ok(String(htmlRes.data).includes('CONFIRMED'));
    });

    await test('6. Duplicate Razorpay webhook event is idempotent', async () => {
      const prevWh = process.env.RAZORPAY_WEBHOOK_SECRET;
      process.env.RAZORPAY_WEBHOOK_SECRET = 'test_wh_secret_123';
      try {
        const eventId = `evt_dup_${ts}`;
        const payload = {
          event: 'order.paid',
          event_id: eventId,
          booking_id: booking.id,
          payment_id: `pay_wh_${ts}`,
          amount: 1637,
          currency: 'INR',
        };
        const rawBody = Buffer.from(JSON.stringify(payload));
        const sig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');

        // Seed processed webhook event and verify duplicate returns 200 idempotently
        await ProcessedWebhookEvent.create({
          event_id: eventId,
          event_type: 'order.paid',
          provider: 'razorpay',
          payment_id: `pay_wh_${ts}`,
          payload_hash: crypto.createHash('sha256').update(rawBody).digest('hex'),
          status: 'processed',
        });

        const whRes = createMockRes();
        await handlePaymentWebhook({
          headers: { 'x-razorpay-signature': sig },
          body: payload,
          rawBody,
        }, whRes);
        assert.strictEqual(whRes.statusCode, 200);
        assert.ok(whRes.data.message.includes('Duplicate'));
      } finally {
        if (prevWh === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
        else process.env.RAZORPAY_WEBHOOK_SECRET = prevWh;
      }
    });
  } finally {
    if (createdBookingIds.length) {
      await Transaction.destroy({ where: { booking_id: createdBookingIds } });
      await Booking.destroy({ where: { id: createdBookingIds } });
    }
    if (createdUserIds.length) {
      await WalletTransaction.destroy({ where: { user_id: createdUserIds } });
      await Wallet.destroy({ where: { user_id: createdUserIds } });
      await User.destroy({ where: { id: createdUserIds } });
    }
    await sequelize.close();
  }

  console.log(`\n================================================================`);
  console.log(`Payment & Ticket Flow Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`================================================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
