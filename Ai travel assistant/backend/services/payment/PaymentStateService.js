'use strict';

const MOCK_STATUSES = {
  PENDING: 'PENDING',
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  AUTHENTICATION_REQUIRED: 'AUTHENTICATION_REQUIRED',
  AUTHENTICATION_SUCCESS: 'AUTHENTICATION_SUCCESS',
  PAYMENT_PROCESSING: 'PAYMENT_PROCESSING',
  PAYMENT_SUCCESS: 'PAYMENT_SUCCESS',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  PAYMENT_CANCELLED: 'PAYMENT_CANCELLED',
  PAYMENT_EXPIRED: 'PAYMENT_EXPIRED',
  CONFIRMED: 'CONFIRMED',
};

const VALID_TRANSITIONS = {
  PENDING: new Set(['AUTHENTICATION_REQUIRED', 'PAYMENT_PROCESSING', 'PAYMENT_FAILED', 'PAYMENT_CANCELLED', 'PAYMENT_EXPIRED']),
  PENDING_PAYMENT: new Set(['AUTHENTICATION_REQUIRED', 'PAYMENT_PROCESSING', 'PAYMENT_FAILED', 'PAYMENT_CANCELLED', 'PAYMENT_EXPIRED']),
  AUTHENTICATION_REQUIRED: new Set(['AUTHENTICATION_REQUIRED', 'AUTHENTICATION_SUCCESS', 'PAYMENT_FAILED', 'PAYMENT_CANCELLED', 'PAYMENT_EXPIRED']),
  AUTHENTICATION_SUCCESS: new Set(['PAYMENT_PROCESSING', 'PAYMENT_SUCCESS', 'PAYMENT_FAILED', 'PAYMENT_CANCELLED', 'PAYMENT_EXPIRED']),
  PAYMENT_PROCESSING: new Set(['PAYMENT_SUCCESS', 'CONFIRMED', 'PAYMENT_FAILED', 'PAYMENT_CANCELLED', 'PAYMENT_EXPIRED']),
  PAYMENT_SUCCESS: new Set(['CONFIRMED']),
  PAYMENT_FAILED: new Set(['PENDING', 'PENDING_PAYMENT', 'AUTHENTICATION_REQUIRED']),
  PAYMENT_CANCELLED: new Set(['PENDING', 'PENDING_PAYMENT', 'AUTHENTICATION_REQUIRED']),
  PAYMENT_EXPIRED: new Set(['PENDING', 'PENDING_PAYMENT', 'AUTHENTICATION_REQUIRED']),
  CONFIRMED: new Set([]),
};

function assertValidMockTransition(fromStatus, toStatus) {
  const from = String(fromStatus || MOCK_STATUSES.PENDING);
  const to = String(toStatus || '');
  const allowed = VALID_TRANSITIONS[from];
  if (!allowed || !allowed.has(to)) {
    const err = new Error(`Invalid payment state transition from ${from} to ${to}.`);
    err.statusCode = 409;
    throw err;
  }
}

function deriveMockStatus(booking, transaction) {
  if (booking?.booking_status === 'Confirmed' && booking?.payment_status === 'Paid') {
    return MOCK_STATUSES.CONFIRMED;
  }
  if (booking?.payment_status === 'Paid') {
    return MOCK_STATUSES.PAYMENT_SUCCESS;
  }
  if (transaction?.status === 'Success') {
    return MOCK_STATUSES.PAYMENT_SUCCESS;
  }
  if (transaction?.status === 'Expired') {
    return MOCK_STATUSES.PAYMENT_EXPIRED;
  }
  if (transaction?.status === 'Cancelled') {
    return MOCK_STATUSES.PAYMENT_CANCELLED;
  }
  if (transaction?.status === 'Failed' || booking?.payment_status === 'Failed') {
    return MOCK_STATUSES.PAYMENT_FAILED;
  }
  if (transaction?.status === 'Processing') {
    return MOCK_STATUSES.PAYMENT_PROCESSING;
  }
  if (transaction?.status === 'Authenticated') {
    return MOCK_STATUSES.AUTHENTICATION_SUCCESS;
  }
  if (transaction?.status === 'Authentication Required') {
    return MOCK_STATUSES.AUTHENTICATION_REQUIRED;
  }
  return MOCK_STATUSES.PENDING_PAYMENT;
}

module.exports = {
  MOCK_STATUSES,
  VALID_TRANSITIONS,
  assertValidMockTransition,
  deriveMockStatus,
};
