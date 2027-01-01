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
 * and executes Razorpay Standard Checkout verification when backend Razorpay keys are configured.
 * Supports Card (Visa/Mastercard/RuPay + Bank OTP), dynamic UPI QR/App intent, and Net Banking.
 */
export async function initiateBookingCheckout({
  bookingId,
  preferredMethod = 'all',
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
      message: `Payment order ${order.order_id} prepared (Pending Payment). Configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET on the backend to enable Razorpay checkout.`,
    };
  }

  const RazorpayCtor = await loadRazorpayScript();

  const methodConfigMap = {
    card: {
      display: {
        blocks: {
          cards: { name: 'Pay with Card', instruments: [{ method: 'card' }] },
        },
        sequence: ['block.cards'],
        preferences: { show_default_blocks: true },
      },
    },
    upi: {
      display: {
        blocks: {
          upi: { name: 'Pay with UPI (QR / UPI App)', instruments: [{ method: 'upi' }] },
        },
        sequence: ['block.upi'],
        preferences: { show_default_blocks: true },
      },
    },
    netbanking: {
      display: {
        blocks: {
          netbanking: { name: 'Pay with Net Banking', instruments: [{ method: 'netbanking' }] },
        },
        sequence: ['block.netbanking'],
        preferences: { show_default_blocks: true },
      },
    },
  };

  const methodLabelMap = {
    card: 'Card',
    upi: 'UPI',
    netbanking: 'Net Banking',
    all: 'Razorpay',
  };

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
      ...(methodConfigMap[preferredMethod] ? { config: methodConfigMap[preferredMethod] } : {}),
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
              message: 'Payment checkout was closed before completion. Your reservation remains Pending Payment.',
            });
          } catch {
            resolve({
              verified: false,
              cancelled: true,
              order,
              message: 'Payment checkout was cancelled. Your reservation remains Pending Payment.',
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
            payment_method: methodLabelMap[preferredMethod] || 'Razorpay',
            gateway_payment_id: rzpResponse.razorpay_payment_id,
            gateway_order_id: rzpResponse.razorpay_order_id,
            gateway_signature: rzpResponse.razorpay_signature,
            details: `Verified Razorpay (${methodLabelMap[preferredMethod] || 'Checkout'}) for ${order.booking_reference || bookingId}`,
          });
          const statusRes = await bookingApi.getPaymentStatus(bookingId);
          window.dispatchEvent(new CustomEvent('aveora:data-changed'));
          resolve({
            verified: true,
            pending: false,
            order,
            transaction: txRes?.data?.transaction || txRes?.data,
            paymentStatus: statusRes?.data || statusRes,
            message: txRes?.data?.message || 'Payment verified and reservation confirmed.',
          });
        } catch (err) {
          reject(new Error(err?.response?.data?.message || 'Server signature verification failed.'));
        }
      },
    });

    if (typeof rzp.on === 'function') {
      rzp.on('payment.failed', async (failEvt) => {
        if (settled) return;
        settled = true;
        const reason =
          failEvt?.error?.description ||
          failEvt?.error?.reason ||
          'Payment failed at the bank or gateway.';
        try {
          await bookingApi.createTransaction({
            booking_id: bookingId,
            gateway_order_id: order.order_id,
            payment_method: methodLabelMap[preferredMethod] || 'Razorpay',
            status: 'Failed',
            details: reason,
          });
        } catch {
          // Non-fatal
        }
        resolve({
          verified: false,
          failed: true,
          order,
          message: reason,
        });
      });
    }

    rzp.open();
  });
}
