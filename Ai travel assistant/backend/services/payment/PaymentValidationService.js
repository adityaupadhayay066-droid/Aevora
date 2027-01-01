'use strict';

const ALLOWED_MOCK_METHODS = new Set([
  'MOCK_CARD',
  'MOCK_UPI',
  'MOCK_NETBANKING',
  'TRAVEL_WALLET',
]);

function assertMockGatewayAllowed() {
  if (process.env.NODE_ENV === 'production') {
    const err = new Error('Simulated payment endpoints are disabled in production.');
    err.statusCode = 403;
    throw err;
  }
}

function normalizeMockMethod(raw) {
  const val = String(raw || '').trim().toUpperCase();
  if (val === 'CARD' || val === 'DEBIT_CARD' || val === 'CREDIT_CARD') return 'MOCK_CARD';
  if (val === 'UPI' || val === 'UPI_QR') return 'MOCK_UPI';
  if (val === 'NETBANKING' || val === 'NET_BANKING') return 'MOCK_NETBANKING';
  if (val === 'WALLET' || val === 'AVEORA_WALLET') return 'TRAVEL_WALLET';
  return val;
}

function validateMockMethod(raw) {
  const normalized = normalizeMockMethod(raw);
  if (!ALLOWED_MOCK_METHODS.has(normalized)) {
    const err = new Error(`Unsupported mock payment method: ${raw || 'empty'}.`);
    err.statusCode = 400;
    throw err;
  }
  return normalized;
}

function validateBookingForMockPayment(booking, user) {
  if (!booking) {
    const err = new Error('Reservation record not found.');
    err.statusCode = 404;
    throw err;
  }

  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';
  if (!isAdmin && Number(booking.user_id) !== Number(user?.id)) {
    const err = new Error('Forbidden: You do not own this reservation.');
    err.statusCode = 403;
    throw err;
  }

  if (booking.booking_status === 'Cancelled') {
    const err = new Error('Cannot initiate payment for a cancelled reservation.');
    err.statusCode = 400;
    throw err;
  }

  if (booking.booking_status === 'Expired' || (booking.expires_at && new Date(booking.expires_at) < new Date())) {
    const err = new Error('Reservation hold has expired. Please create a new reservation.');
    err.statusCode = 400;
    throw err;
  }

  if (booking.payment_status === 'Paid') {
    const err = new Error('This reservation has already been paid.');
    err.statusCode = 400;
    throw err;
  }

  const authoritativeAmount = Number(booking.ticket_fare != null ? booking.ticket_fare : booking.total_fare);
  if (!Number.isFinite(authoritativeAmount) || authoritativeAmount <= 0) {
    const err = new Error('Invalid authoritative reservation fare.');
    err.statusCode = 400;
    throw err;
  }

  return authoritativeAmount;
}

module.exports = {
  ALLOWED_MOCK_METHODS,
  assertMockGatewayAllowed,
  normalizeMockMethod,
  validateMockMethod,
  validateBookingForMockPayment,
};
