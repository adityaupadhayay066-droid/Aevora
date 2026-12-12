import { bookingApi } from '../services/api';

let razorpayScriptPromise = null;

export function loadRazorpayScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is not available.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        reject(new Error('Razorpay Checkout SDK did not initialize.'));
      }
    };
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error('Unable to load Razorpay Checkout script (offline or blocked).'));
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

/**
 * Initiates a server-authoritative payment order for an Express booking
 * and executes Razorpay Checkout verification when backend Razorpay keys are configured.
 * Never fabricates a payment signature or simulated success response.
 */
export async function initiateBookingCheckout({
  bookingId,
  prefill = {},
  onStatusChange,
}) {
  if (!bookingId) {
    throw new Error('Booking ID is required to start payment checkout.');
  }

  onStatusChange?.('creating-order');
  const orderRes = await bookingApi.createPaymentOrder(bookingId);
  const order = orderRes?.data || orderRes;

  if (!order?.order_id) {
    throw new Error('Server did not return a valid payment order.');
  }

  // If server has no live/test Razorpay credentials configured, keep honest PENDING status
  if (!order.is_live) {
    onStatusChange?.('recording-pending');
    await bookingApi.createTransaction({
      booking_id: bookingId,
      gateway_order_id: order.order_id,
      payment_method: 'Gateway Pending',
      details: `Order ${order.order_id} created without active Razorpay gateway keys on backend.`,
    });

    const statusRes = await bookingApi.getPaymentStatus(bookingId);
    const paymentStatus = statusRes?.data || statusRes;
    window.dispatchEvent(new CustomEvent('aveora:data-changed'));
    return {
      verified: false,
      pending: true,
      order,
      paymentStatus,
      message: `Payment order ${order.order_id} prepared (status: Pending). Configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in backend .env to enable live Razorpay popup capture.`,
    };
  }

  // Open real Razorpay Checkout popup when keys are configured on backend
  const RazorpayCtor = await loadRazorpayScript();

  return new Promise((resolve, reject) => {
    let settled = false;

    const rzp = new RazorpayCtor({
      key: order.key_id,
      amount: order.amount_in_paise,
      currency: order.currency || 'INR',
      order_id: order.order_id,
      name: 'Aveora',
      description: `Booking Reference: ${order.booking_reference || bookingId}`,
      prefill: {
        name: prefill.name || undefined,
        email: prefill.email || undefined,
        contact: prefill.contact || undefined,
      },
      theme: { color: '#C4A77D' },
      modal: {
        ondismiss: async () => {
          if (settled) return;
          settled = true;
          try {
            const statusRes = await bookingApi.getPaymentStatus(bookingId);
            resolve({
              verified: false,
              cancelled: true,
              order,
              paymentStatus: statusRes?.data || statusRes,
              message: 'Payment checkout closed before completion. Booking remains Pending.',
            });
          } catch {
            resolve({
              verified: false,
              cancelled: true,
              order,
              message: 'Payment checkout dismissed.',
            });
          }
        },
      },
      handler: async (rzpResponse) => {
        if (settled) return;
        settled = true;
        try {
          onStatusChange?.('verifying-signature');
          const txRes = await bookingApi.createTransaction({
            booking_id: bookingId,
            payment_method: 'Razorpay',
            gateway_payment_id: rzpResponse.razorpay_payment_id,
            gateway_order_id: rzpResponse.razorpay_order_id,
            gateway_signature: rzpResponse.razorpay_signature,
            details: `Verified Razorpay checkout for ${order.booking_reference || bookingId}`,
          });
          const statusRes = await bookingApi.getPaymentStatus(bookingId);
          window.dispatchEvent(new CustomEvent('aveora:data-changed'));
          resolve({
            verified: true,
            pending: false,
            order,
            transaction: txRes?.data?.transaction || txRes?.data,
            paymentStatus: statusRes?.data || statusRes,
            message: txRes?.data?.message || 'Payment verified and booking confirmed.',
          });
        } catch (err) {
          reject(new Error(err?.response?.data?.message || 'Server signature verification failed.'));
        }
      },
    });

    rzp.open();
  });
}
