'use strict';

const MOCK_STATUSES = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAYMENT_PROCESSING: 'PAYMENT_PROCESSING',
  PAYMENT_SUCCESS: 'PAYMENT_SUCCESS',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  PAYMENT_CANCELLED: 'PAYMENT_CANCELLED',
  PAYMENT_EXPIRED: 'PAYMENT_EXPIRED',
  CONFIRMED: 'CONFIRMED',
};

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
  return MOCK_STATUSES.PENDING_PAYMENT;
}

module.exports = {
  MOCK_STATUSES,
  deriveMockStatus,
};
