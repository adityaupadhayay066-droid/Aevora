/**
 * Opens a clean MakeMyTrip-style printable Tax Invoice window for a hotel/stay reservation.
 */
export function openHotelInvoicePrint(reservation) {
  if (!reservation || typeof window === 'undefined') return;

  const refCode =
    reservation.bookingReference ||
    reservation.reservation_code ||
    reservation.id ||
    'AVEORA-STAY';
  const hotelName = reservation.hotelName || reservation.hotel_name || 'Aveora Partner Stay';
  const city = reservation.city || 'India';
  const roomType = reservation.roomType || reservation.room_type || 'Standard Room';
  const guestName = reservation.guestName || reservation.guest_name || 'Guest';
  const guestEmail = reservation.guestEmail || reservation.guest_email || '';
  const guestPhone = reservation.guestPhone || reservation.guest_phone || '';
  const checkIn = reservation.checkInDate || reservation.check_in_date || '';
  const checkOut = reservation.checkOutDate || reservation.check_out_date || '';
  const nights = Number(reservation.nights || 1);
  const units = Number(reservation.unitsCount || reservation.units_count || 1);
  const guests = Number(reservation.guestsCount || reservation.guests_count || 1);
  const mealPlan = reservation.mealPlan || reservation.meal_plan || 'Room Only';
  const paymentMethod = reservation.paymentMethod || reservation.payment_method || 'Pay at Property';
  const paymentStatus = reservation.paymentStatus || reservation.payment_status || 'CONFIRMED';
  const status = reservation.status || 'CONFIRMED';

  const pricing = reservation.pricing || {};
  const baseTotal = Number(pricing.baseTotal ?? reservation.base_total ?? 0);
  const mealsTotal = Number(pricing.mealsTotal ?? reservation.meals_total ?? 0);
  const discount = Number(pricing.discount ?? reservation.discount ?? 0);
  const taxes = Number(pricing.taxes ?? reservation.taxes ?? 0);
  const grandTotal = Number(pricing.grandTotal ?? reservation.grand_total ?? 0);
  const promoCode = pricing.promoCode || reservation.promo_code || '';

  const escapeHtml = (val) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Aveora Tax Invoice - ${escapeHtml(refCode)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 32px; }
    .sheet { max-width: 760px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 12px 36px rgba(15,23,42,0.08); }
    .header { background: #080E0B; color: #F3F1E9; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 22px; letter-spacing: 0.16em; text-transform: uppercase; color: #C8AD80; font-weight: 600; }
    .sub { font-size: 11px; color: #94a3b8; margin-top: 4px; letter-spacing: 0.08em; text-transform: uppercase; }
    .badge { display: inline-block; padding: 6px 12px; border-radius: 999px; background: rgba(200,173,128,0.16); border: 1px solid rgba(200,173,128,0.45); color: #C8AD80; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
    .body { padding: 28px; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 24px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; margin-bottom: 4px; }
    .val { font-size: 14px; font-weight: 600; color: #0f172a; }
    .muted { font-size: 12px; color: #475569; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { padding: 11px 12px; border-bottom: 1px solid #e2e8f0; text-align: left; font-size: 13px; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total-row td { font-size: 16px; font-weight: 700; background: #080E0B; color: #F3F1E9; border-bottom: none; }
    .total-row td.num { color: #C8AD80; }
    .footer { padding: 18px 28px; background: #f8fafc; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #64748b; }
    .btn { padding: 8px 16px; background: #080E0B; color: #C8AD80; border: none; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .btn { display: none; } .sheet { box-shadow: none; border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">AVEORA</div>
        <div class="sub">Stay Confirmation &amp; Tax Invoice</div>
      </div>
      <div style="text-align:right">
        <div class="badge">${escapeHtml(status)}</div>
        <div style="font-size:12px;color:#cbd5e1;margin-top:6px;">Ref: <strong>${escapeHtml(refCode)}</strong></div>
      </div>
    </div>
    <div class="body">
      <div class="grid">
        <div class="box">
          <div class="label">Property</div>
          <div class="val">${escapeHtml(hotelName)}</div>
          <div class="muted">${escapeHtml(city)} &bull; ${escapeHtml(roomType)}</div>
          <div class="muted">${units} Room(s) &bull; ${guests} Guest(s) &bull; ${escapeHtml(mealPlan)}</div>
        </div>
        <div class="box">
          <div class="label">Guest Details</div>
          <div class="val">${escapeHtml(guestName)}</div>
          ${guestEmail ? `<div class="muted">${escapeHtml(guestEmail)}</div>` : ''}
          ${guestPhone ? `<div class="muted">${escapeHtml(guestPhone)}</div>` : ''}
        </div>
        <div class="box">
          <div class="label">Stay Schedule</div>
          <div class="val">${escapeHtml(checkIn)} &rarr; ${escapeHtml(checkOut)}</div>
          <div class="muted">${nights} Night(s) &bull; Check-in 12:00 PM / Check-out 11:00 AM</div>
        </div>
        <div class="box">
          <div class="label">Payment</div>
          <div class="val">${escapeHtml(paymentMethod)}</div>
          <div class="muted">Status: ${escapeHtml(paymentStatus)}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th class="num">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Base Room Tariff (${nights} night &times; ${units} unit)</td>
            <td class="num">₹${baseTotal.toLocaleString('en-IN')}</td>
          </tr>
          ${
            mealsTotal > 0
              ? `<tr><td>Meal Plan (${escapeHtml(mealPlan)})</td><td class="num">₹${mealsTotal.toLocaleString('en-IN')}</td></tr>`
              : ''
          }
          ${
            discount > 0
              ? `<tr><td>Promo Discount ${promoCode ? `(${escapeHtml(promoCode)})` : ''}</td><td class="num" style="color:#15803d;">-₹${discount.toLocaleString('en-IN')}</td></tr>`
              : ''
          }
          <tr>
            <td>GST &amp; Hospitality Taxes (12%)</td>
            <td class="num">₹${taxes.toLocaleString('en-IN')}</td>
          </tr>
          <tr class="total-row">
            <td>Grand Total</td>
            <td class="num">₹${grandTotal.toLocaleString('en-IN')}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="footer">
      <span>Generated by Aveora Stays Desk &bull; Valid Electronic Tax Invoice</span>
      <button class="btn" onclick="window.print()">Print / Save PDF</button>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=860,height=780');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
