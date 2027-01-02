import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2, Mail } from 'lucide-react';
import Container from '../ui/Container';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { newsletterApi } from '../../services/api/editorialApi';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function NewsletterSection() {
  const reducedMotion = usePrefersReducedMotion();
  const [email, setEmail] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'info' | 'error', text: string }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();

    if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
      setFeedback({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (!consentChecked) {
      setFeedback({
        type: 'error',
        text: 'Please agree to the Privacy Policy and consent to receive travel updates.',
      });
      return;
    }

    setLoading(true);
    setFeedback(null);
    try {
      const res = await newsletterApi.subscribe(trimmed);
      if (res?.alreadySubscribed) {
        setFeedback({
          type: 'info',
          text: res.message || 'This email is already subscribed to Aveora Travel Updates.',
        });
      } else {
        setFeedback({
          type: 'success',
          text: res?.message || 'You are subscribed to Aveora Travel Updates.',
        });
        setEmail('');
        setConsentChecked(false);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to subscribe right now. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="newsletter-section"
      className="py-24 sm:py-32 bg-[#0B0D10] border-t border-white/[0.08]"
    >
      <Container>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-4xl mx-auto bg-[#12161B] border border-[#C6A76A]/25 rounded-[2px] p-8 sm:p-14"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-3">
                <span className="h-px w-6 bg-[#C6A76A]" />
                <span className="font-sans text-[10px] uppercase tracking-[0.3em] text-[#C6A76A]">
                  Travel Updates
                </span>
              </div>

              <h2 className="font-atelier font-normal text-3xl sm:text-4xl text-[#F5F2EA] tracking-[-0.015em] leading-[1.1]">
                Receive Quietly Curated{' '}
                <span className="italic text-[#C6A76A]">Route Dispatches.</span>
              </h2>

              <p className="text-sm text-[#A5A8AD] font-light leading-relaxed">
                Seasonal destination notes, new rail corridor advisories, and editorial stories delivered directly—never spam, unsubscribe anytime.
              </p>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Mail className="w-4 h-4 text-[#C6A76A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      id="newsletter-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      aria-label="Email address for travel updates"
                      disabled={loading}
                      className="w-full h-12 pl-10 pr-4 bg-[#0B0D10] border border-white/[0.15] focus:border-[#C6A76A] focus:outline-none rounded-[2px] text-sm text-[#F5F2EA] placeholder:text-[#A5A8AD]/65 transition-colors disabled:opacity-60"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="h-12 px-6 bg-[#C6A76A] hover:bg-[#d4b67b] text-[#0B0D10] font-sans text-[11px] font-semibold uppercase tracking-[0.2em] rounded-[2px] transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    <span>{loading ? 'Subscribing...' : 'Subscribe'}</span>
                  </button>
                </div>

                <label
                  htmlFor="newsletter-privacy-consent"
                  className="flex items-start gap-2.5 text-xs text-[#A5A8AD] cursor-pointer select-none leading-snug"
                >
                  <input
                    id="newsletter-privacy-consent"
                    type="checkbox"
                    required
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 w-3.5 h-3.5 rounded-[2px] accent-[#C6A76A] [color-scheme:dark] cursor-pointer shrink-0"
                  />
                  <span>
                    I agree to the{' '}
                    <Link to="/privacy-policy" className="text-[#C6A76A] hover:underline font-medium">
                      Privacy Policy
                    </Link>{' '}
                    and consent to the processing of my email for travel updates.
                  </span>
                </label>
              </form>

              {feedback && (
                <div
                  role="status"
                  className={`p-3 rounded-[2px] border text-xs flex items-start gap-2 ${
                    feedback.type === 'error'
                      ? 'bg-[#190D10] border-[#C81E32]/45 text-[#FCA5A5]'
                      : feedback.type === 'info'
                      ? 'bg-[#191E24] border-[#C6A76A]/45 text-[#F5F2EA]'
                      : 'bg-[#0F1D18] border-[#4E8B63]/45 text-[#91B39A]'
                  }`}
                >
                  {feedback.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#C6A76A]" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              <p className="text-[11px] text-[#A5A8AD]/80 font-sans">
                Email only—no personal data stored.{' '}
                <Link to="/unsubscribe" className="text-[#C6A76A] hover:underline">
                  Manage / Unsubscribe
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
