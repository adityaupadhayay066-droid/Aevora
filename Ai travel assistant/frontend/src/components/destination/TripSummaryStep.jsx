import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bed,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  MapPin,
  Ticket,
  Train,
  Users,
} from 'lucide-react';

export default function TripSummaryStep({
  destination,
  originQuery,
  departureDate,
  returnDate,
  passengers,
  bookedJourney,
  bookedStay,
  onEditTransport,
  onEditHotel,
  onEditHostel,
}) {
  const transportAmount = bookedJourney
    ? Number(bookedJourney.total_amount ?? bookedJourney.fare_paid ?? bookedJourney.amount ?? 0)
    : 0;

  const stayAmount = bookedStay
    ? Number(
        bookedStay.pricing?.grandTotal ??
          bookedStay.grandTotal ??
          bookedStay.total_amount ??
          bookedStay.totalPrice ??
          0
      )
    : 0;

  const confirmedTotal = transportAmount + stayAmount;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[rgba(200,173,128,0.14)]">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C8AD80] block mb-1">
              Step 04 · Consolidated Trip Review
            </span>
            <h2 className="font-atelier text-3xl text-[#F3F1E9] font-normal">
              Your {destination.name} Itinerary Summary
            </h2>
          </div>

          <Link
            to="/dashboard/bookings"
            className="h-10 px-5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 self-start md:self-auto"
          >
            <Ticket className="w-4 h-4" />
            <span>Open My Trips &amp; Bookings</span>
          </Link>
        </div>

        {/* Trip Context Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-[#080E0B] border border-white/[0.08]">
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587] flex items-center gap-1.5 mb-1">
              <MapPin className="w-3.5 h-3.5 text-[#C8AD80]" />
              Destination
            </span>
            <p className="text-sm font-medium text-[#F3F1E9]">{destination.name}</p>
            <p className="text-xs text-[#A4ADA4] mt-0.5">{destination.region}</p>
          </div>

          <div className="p-4 rounded-lg bg-[#080E0B] border border-white/[0.08]">
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587] flex items-center gap-1.5 mb-1">
              <Train className="w-3.5 h-3.5 text-[#C8AD80]" />
              Departure Origin
            </span>
            <p className="text-sm font-medium text-[#F3F1E9]">{originQuery || 'Flexible'}</p>
            <p className="text-xs text-[#A4ADA4] mt-0.5">To {destination.gatewayStation?.station_name || destination.name}</p>
          </div>

          <div className="p-4 rounded-lg bg-[#080E0B] border border-white/[0.08]">
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587] flex items-center gap-1.5 mb-1">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80]" />
              Travel Dates
            </span>
            <p className="text-sm font-mono text-[#F3F1E9]">{departureDate || '—'}</p>
            <p className="text-xs font-mono text-[#A4ADA4] mt-0.5">
              Return: {returnDate || 'One-way / Open'}
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#080E0B] border border-white/[0.08]">
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587] flex items-center gap-1.5 mb-1">
              <Users className="w-3.5 h-3.5 text-[#C8AD80]" />
              Travellers
            </span>
            <p className="text-sm font-medium text-[#F3F1E9]">
              {passengers} {passengers === 1 ? 'Traveller' : 'Travellers'}
            </p>
          </div>
        </div>

        {/* Transport & Stay Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Transport Selection */}
          <div className="p-5 rounded-xl bg-[#080E0B] border border-[rgba(200,173,128,0.18)] flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80]">
                  Transportation
                </span>
                {bookedJourney ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {bookedJourney.booking_status || 'Booked'}
                  </span>
                ) : (
                  <span className="text-[11px] font-mono text-[#809587]">Not Selected</span>
                )}
              </div>

              {bookedJourney ? (
                <div className="space-y-2">
                  <h3 className="font-atelier text-2xl text-[#F3F1E9]">
                    {bookedJourney.train_name || bookedJourney.service_name || `Train #${bookedJourney.train_number || ''}`}
                  </h3>
                  <p className="text-xs text-[#A4ADA4]">
                    Ref:{' '}
                    <span className="font-mono text-[#C8AD80]">
                      {bookedJourney.booking_reference || bookedJourney.id}
                    </span>{' '}
                    · Payment: {bookedJourney.payment_status || 'Pending'}
                  </p>
                  <p className="text-sm font-mono text-[#F3F1E9]">
                    Fare: ₹{Math.round(transportAmount).toLocaleString('en-IN')}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm text-[#F3F1E9]">No transport reservation in this session.</p>
                  <p className="text-xs text-[#809587]">
                    Transport is optional—add verified rail/transit anytime or travel independently.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between">
              <button
                type="button"
                onClick={onEditTransport}
                className="text-xs font-mono uppercase tracking-[0.14em] text-[#C8AD80] hover:text-white cursor-pointer"
              >
                {bookedJourney ? 'Modify / Add Transport' : 'Search Transportation →'}
              </button>
              {bookedJourney && bookedJourney.id && (
                <Link
                  to={`/dashboard/bookings/${encodeURIComponent(bookedJourney.id)}`}
                  className="text-xs text-[#A4ADA4] hover:text-white underline"
                >
                  Complete Payment / Ticket
                </Link>
              )}
            </div>
          </div>

          {/* Accommodation Selection */}
          <div className="p-5 rounded-xl bg-[#080E0B] border border-[rgba(200,173,128,0.18)] flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80]">
                  Accommodation
                </span>
                {bookedStay ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {bookedStay.status || 'Confirmed'}
                  </span>
                ) : (
                  <span className="text-[11px] font-mono text-[#809587]">Not Selected</span>
                )}
              </div>

              {bookedStay ? (
                <div className="space-y-2">
                  <h3 className="font-atelier text-2xl text-[#F3F1E9]">
                    {bookedStay.hotelName || bookedStay.hotel_name}
                  </h3>
                  <p className="text-xs text-[#A4ADA4]">
                    {bookedStay.roomType || bookedStay.room_type} · Ref:{' '}
                    <span className="font-mono text-[#C8AD80]">
                      {bookedStay.bookingReference || bookedStay.id}
                    </span>
                  </p>
                  <p className="text-xs font-mono text-[#C7D0C7]">
                    {bookedStay.checkInDate} → {bookedStay.checkOutDate}
                  </p>
                  <p className="text-sm font-mono text-[#F3F1E9]">
                    Stay Total: ₹{Math.round(stayAmount).toLocaleString('en-IN')}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm text-[#F3F1E9]">No hotel or hostel reservation in this session.</p>
                  <p className="text-xs text-[#809587]">
                    Choose independently between curated hotels or backpacker hostels &amp; dorms.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onEditHotel}
                className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.14em] text-[#C8AD80] hover:text-white cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{bookedStay ? 'Browse Hotels' : 'Select Hotel'}</span>
              </button>
              <button
                type="button"
                onClick={onEditHostel}
                className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.14em] text-[#C8AD80] hover:text-white cursor-pointer"
              >
                <Bed className="w-3.5 h-3.5" />
                <span>{bookedStay ? 'Browse Hostels' : 'Select Hostel / Dorm'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Consolidated Cost Footer (Only real booked items) */}
        <div className="p-5 rounded-xl bg-[#142019] border border-[rgba(200,173,128,0.24)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" />
              Confirmed Booking Total
            </span>
            <p className="text-xs text-[#A4ADA4]">
              Only verified reservations are included. Skipped or unselected services carry ₹0 charge.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F3F1E9]">
              ₹{Math.round(confirmedTotal).toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
