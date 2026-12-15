import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import Container from '../components/ui/Container';
import { newsletterApi } from '../services/api/editorialApi';

export default function UnsubscribePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(Boolean(token));
  const [status, setStatus] = useState(null); // { type: 'success' | 'error', text: string }

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    newsletterApi
      .unsubscribe({ token })
      .then((res) => {
        if (!cancelled) {
          setStatus({
            type: 'success',
            text: res?.message || 'You have been unsubscribed from Aveora Travel Updates.',
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus({
            type: 'error',
            text: err?.response?.data?.message || 'Invalid or expired unsubscribe link.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setStatus({ type: 'error', text: 'Please enter your subscribed email address.' });
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      const res = await newsletterApi.unsubscribe({ email: trimmed });
      setStatus({
        type: 'success',
        text: res?.message || 'You have been unsubscribed from Aveora Travel Updates.',
      });
      setEmail('');
    } catch (err) {
      setStatus({
        type: 'error',
        text: err?.response?.data?.message || 'Subscription record not found.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F5F2EA] pt-32 pb-20 flex items-center">
      <Container>
        <div className="max-w-md mx-auto p-8 bg-[#12161B] border border-white/[0.12] rounded-[2px] space-y-5">
          <div className="space-y-2">
            <p className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#C6A76A]">
              Aveora Newsletter
            </p>
            <h1 className="font-atelier text-3xl text-[#F5F2EA]">Unsubscribe</h1>
            <p className="text-xs sm:text-sm text-[#A5A8AD] font-light">
              Enter your email address below to opt out of Aveora Travel Updates.
            </p>
          </div>

          {!token && (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="relative">
                <Mail className="w-4 h-4 text-[#C6A76A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 pl-10 pr-4 bg-[#0B0D10] border border-white/[0.15] focus:border-[#C6A76A] focus:outline-none rounded-[2px] text-sm text-[#F5F2EA]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 bg-[#191E24] hover:bg-[#1f262e] border border-[#C6A76A]/50 text-[11px] font-sans uppercase tracking-[0.2em] text-[#F5F2EA] rounded-[2px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6A76A]" />}
                <span>{loading ? 'Processing...' : 'Confirm Unsubscribe'}</span>
              </button>
            </form>
          )}

          {loading && token && (
            <div className="py-4 flex items-center gap-2 text-xs text-[#A5A8AD]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C6A76A]" />
              <span>Updating your preferences...</span>
            </div>
          )}

          {status && (
            <div
              className={`p-3 rounded-[2px] border text-xs flex items-start gap-2 ${
                status.type === 'error'
                  ? 'bg-[#190D10] border-[#C81E32]/45 text-[#FCA5A5]'
                  : 'bg-[#0F1D18] border-[#4E8B63]/45 text-[#91B39A]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{status.text}</span>
            </div>
          )}

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[10.5px] font-sans uppercase tracking-[0.2em] text-[#C6A76A] hover:underline pt-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return Home</span>
          </Link>
        </div>
      </Container>
    </div>
  );
}
