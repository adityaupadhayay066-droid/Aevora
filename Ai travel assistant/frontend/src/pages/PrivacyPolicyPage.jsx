import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Cookie, Lock, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import Container from '../components/ui/Container';
import { openCookieSettings } from '../utils/cookieConsent';

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#05080D] text-[#F1F3ED] pt-24 pb-20 font-sans">
      <Container>
        <div className="max-w-4xl mx-auto space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.1] pb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#C7AD85] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return Home</span>
            </Link>
            <button
              type="button"
              onClick={openCookieSettings}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[2px] border border-[#C7AD85]/40 text-xs font-mono text-[#C7AD85] hover:bg-[#C7AD85]/10 transition-colors cursor-pointer"
            >
              <Cookie className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cookie Settings</span>
            </button>
          </div>

          <header className="space-y-3">
            <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.28em] text-[#C7AD85]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>India DPDP Act &amp; EU GDPR Notice</span>
            </span>
            <h1 className="font-atelier text-4xl sm:text-5xl text-white font-normal tracking-tight">
              Privacy Policy &amp; Data Protection
            </h1>
            <p className="text-sm text-[#B8BEC7] leading-relaxed">
              Effective Date: [EFFECTIVE_DATE] &bull; Data Fiduciary / Controller: <strong className="text-white">[BRAND_LEGAL_NAME]</strong>
            </p>
          </header>

          <section className="rounded-xl bg-[#0B111A] border border-white/[0.1] p-6 sm:p-8 space-y-4">
            <h2 className="font-atelier text-2xl text-white">1. Personal Data We Collect</h2>
            <p className="text-sm text-[#B8BEC7] leading-relaxed">
              <strong className="text-white">[BRAND_NAME]</strong> collects only the personal data strictly necessary to provide travel route planning, bookings, authentication, and requested communications:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm text-[#B8BEC7]">
              <li><strong className="text-white">Account &amp; Identity Data:</strong> Full name, email address, phone number (optional), encrypted password hash, and optional WebAuthn passkey credentials.</li>
              <li><strong className="text-white">Travel &amp; Reservation Data:</strong> Passenger names, ages, journey dates, itinerary preferences, and masked hotel check-in ID metadata where required by hospitality partners.</li>
              <li><strong className="text-white">Wallet &amp; Transaction Metadata:</strong> Internal wallet ledger entries, transaction references, and payment status logs (we never collect or store raw 16-digit card numbers or CVVs).</li>
              <li><strong className="text-white">Security &amp; Essential Session Data:</strong> Session identifiers, CSRF tokens, login timestamps, and IP-based abuse-prevention logs.</li>
            </ul>
          </section>

          <section className="rounded-xl bg-[#0B111A] border border-white/[0.1] p-6 sm:p-8 space-y-4">
            <h2 className="font-atelier text-2xl text-white">2. Why We Collect &amp; Process Your Data</h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-[#B8BEC7]">
              <li>To create and authenticate your member account, enforce two-factor authentication, and protect against unauthorized access.</li>
              <li>To process rail, transport, and stay reservations, generate tickets/invoices, and manage Aveora Wallet balances.</li>
              <li>To send transactional confirmations, security alerts, and optional travel updates (only where you have given explicit consent).</li>
              <li>To respond to customer support inquiries and emergency SOS requests.</li>
            </ul>
          </section>

          <section className="rounded-xl bg-[#0B111A] border border-white/[0.1] p-6 sm:p-8 space-y-4">
            <h2 className="font-atelier text-2xl text-white">3. Your Rights (DPDP Act 2023 &amp; GDPR)</h2>
            <p className="text-sm text-[#B8BEC7] leading-relaxed">
              Under India's Digital Personal Data Protection (DPDP) Act and the EU General Data Protection Regulation (GDPR), you have the right to:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm text-[#B8BEC7]">
              <li><strong className="text-white">Access &amp; Correction:</strong> Review and update your profile and booking records from your Member Dashboard.</li>
              <li><strong className="text-white">Withdraw Consent:</strong> Opt out of travel updates via any unsubscribe link, withdraw non-essential cookie consent anytime using <button type="button" onClick={openCookieSettings} className="text-[#C7AD85] underline cursor-pointer">Cookie Settings</button>, or contact us directly.</li>
              <li><strong className="text-white">Data Deletion / Erasure:</strong> Request permanent deletion of your account and associated personal records (subject to statutory billing/tax retention obligations).</li>
              <li><strong className="text-white">Grievance Redressal:</strong> Escalate any privacy concern to our designated Grievance Officer listed below.</li>
            </ul>
          </section>

          <section className="rounded-xl bg-[#0B111A] border border-[#C7AD85]/30 p-6 sm:p-8 space-y-4">
            <h2 className="font-atelier text-2xl text-white flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-[#C7AD85]" aria-hidden="true" />
              <span>4. How to Request Data Deletion or Contact Us</span>
            </h2>
            <p className="text-sm text-[#B8BEC7] leading-relaxed">
              To withdraw consent, export your data, or request account &amp; personal data deletion, email us from your registered address:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
              <div className="p-4 rounded-lg bg-[#05080D] border border-white/[0.1] space-y-1">
                <span className="text-[#C7AD85] uppercase tracking-[0.16em] block">Privacy &amp; Deletion Desk</span>
                <p className="text-white inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#C7AD85]" aria-hidden="true" />
                  <span>[PRIVACY_CONTACT_EMAIL]</span>
                </p>
                <p className="text-[#858D99]">Entity: [Averoa(Ai based Travel assistant)]</p>
                <p className="text-[#858D99]">Address: [COMPANY_ADDRESS]</p>
              </div>
              <div className="p-4 rounded-lg bg-[#05080D] border border-white/[0.1] space-y-1">
                <span className="text-[#C7AD85] uppercase tracking-[0.16em] block">DPDP Grievance Officer</span>
                <p className="text-white inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#C7AD85]" aria-hidden="true" />
                  <span>[GRIEVANCE_OFFICER_NAME]</span>
                </p>
                <p className="text-white">[adityaupadhayay066@gmail.com]</p>
                <p className="text-[#858D99]">Response SLA: Within 7 business days</p>
              </div>
            </div>
          </section>
        </div>
      </Container>
    </main>
  );
}
