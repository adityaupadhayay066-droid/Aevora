import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Loader2, Send, Trash2, X } from 'lucide-react';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useAuth } from '../../context/AuthContext';
import { useScrollState } from '../../hooks/useScrollState';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

function AroraRobotLogo({ size = 18 }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      animate={reducedMotion ? undefined : { y: [0, -1.5, 0] }}
      transition={reducedMotion ? undefined : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      className="shrink-0"
    >
      {/* Antenna stem */}
      <line x1="12" y1="3.5" x2="12" y2="6.5" stroke="#C7AD85" strokeWidth="1.5" strokeLinecap="round" />
      {/* Glowing antenna orb */}
      <motion.circle
        cx="12"
        cy="2.6"
        r="1.4"
        fill="#C7AD85"
        animate={reducedMotion ? undefined : { opacity: [0.45, 1, 0.45], scale: [0.9, 1.15, 0.9] }}
        transition={reducedMotion ? undefined : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Ear sensors */}
      <rect x="2.2" y="10.5" width="1.8" height="4" rx="0.9" fill="#C7AD85" opacity="0.75" />
      <rect x="20" y="10.5" width="1.8" height="4" rx="0.9" fill="#C7AD85" opacity="0.75" />
      {/* Robot head */}
      <rect
        x="4.5"
        y="6.5"
        width="15"
        height="12.5"
        rx="4"
        stroke="#C7AD85"
        strokeWidth="1.6"
        fill="rgba(199, 173, 133, 0.1)"
      />
      {/* Animated blinking eyes */}
      <motion.rect
        x="8"
        y="11"
        width="2.2"
        height="2.6"
        rx="1.1"
        fill="#F5F2EC"
        animate={reducedMotion ? undefined : { scaleY: [1, 1, 0.15, 1, 1] }}
        transition={reducedMotion ? undefined : { duration: 3.6, repeat: Infinity, times: [0, 0.45, 0.5, 0.55, 1] }}
        style={{ transformOrigin: '9.1px 12.3px' }}
      />
      <motion.rect
        x="13.8"
        y="11"
        width="2.2"
        height="2.6"
        rx="1.1"
        fill="#F5F2EC"
        animate={reducedMotion ? undefined : { scaleY: [1, 1, 0.15, 1, 1] }}
        transition={reducedMotion ? undefined : { duration: 3.6, repeat: Infinity, times: [0, 0.45, 0.5, 0.55, 1] }}
        style={{ transformOrigin: '14.9px 12.3px' }}
      />
      {/* Smile / visor line */}
      <path
        d="M9.5 15.8C10.3 16.5 13.7 16.5 14.5 15.8"
        stroke="#C7AD85"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

const QUICK_QUESTIONS = [
  'Best time to visit Kashmir?',
  'Top 3 places in Udaipur',
  'Packing tips for Manali',
];

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hello! I am Arora, your AI travel assistant. Ask me any simple travel question — destinations, best seasons, packing tips, or trip ideas.',
};

export default function LandingAIChatWidget() {
  const { isAuthenticated } = useAuth();
  const { isScrolled, isScrolling } = useScrollState(320);
  const reducedMotion = usePrefersReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);

  const widgetRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  // Hydrate Arora chat history from MySQL DB when signed in
  useEffect(() => {
    if (!isAuthenticated) {
      setMessages([WELCOME_MESSAGE]);
      return undefined;
    }

    let cancelled = false;
    aiStudioApi
      .getChatHistory()
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.history) ? res.history : Array.isArray(res) ? res : [];
        if (rows.length === 0) return;

        const hydrated = rows
          .slice(0, 15)
          .reverse()
          .flatMap((entry) => [
            {
              id: `db-u-${entry.id}`,
              role: 'user',
              text: entry.message,
            },
            {
              id: `db-a-${entry.id}`,
              role: 'assistant',
              text: entry.bot_reply || entry.response || '',
            },
          ])
          .filter((m) => m.text);

        if (hydrated.length > 0) {
          setMessages([WELCOME_MESSAGE, ...hydrated]);
        }
      })
      .catch(() => {
        // Keep welcome message if history fetch fails
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Close Arora chat when clicking anywhere outside the widget on the landing page
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (e) => {
      if (widgetRef.current && !widgetRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    return () => document.removeEventListener('pointerdown', handleOutsideClick);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  const sendQuestion = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || loading) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await aiStudioApi.sendChatMessage(text);
      const reply =
        res?.response ||
        res?.reply ||
        res?.message ||
        'I could not generate a reply right now. Please try again.';
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply },
      ]);
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        'Unable to reach Arora right now. Make sure the backend server is running.';
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', text: errMsg, isError: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const handleClearHistory = async () => {
    if (clearing || loading) return;
    setClearing(true);
    try {
      if (isAuthenticated) {
        await aiStudioApi.clearChatHistory();
      }
      setMessages([WELCOME_MESSAGE]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-clear-${Date.now()}`,
          role: 'assistant',
          text: 'Could not clear saved history from the database. Please try again.',
          isError: true,
        },
      ]);
    } finally {
      setClearing(false);
    }
  };

  const bottomOffsetClass = isScrolled ? 'bottom-20 sm:bottom-22' : 'bottom-6 sm:bottom-8';

  return (
    <div
      ref={widgetRef}
      className={`fixed right-5 sm:right-8 z-50 transition-all duration-300 ${bottomOffsetClass} ${
        isScrolling
          ? 'opacity-0 translate-y-3 pointer-events-none'
          : 'opacity-100 translate-y-0 pointer-events-auto'
      }`}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="arora-dialog"
            role="dialog"
            aria-label="Arora AI Assistant Chat"
            data-lenis-prevent
            onWheel={(e) => e.stopPropagation()}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.88, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.9, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            style={{ transformOrigin: 'bottom right' }}
            className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[390px] rounded-xl bg-[#070B12]/50 backdrop-blur-2xl border border-[#C7AD85]/30 shadow-[0_24px_64px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden"
          >
          {/* Header */}
          <div className="px-4 py-3 bg-[#05080D]/45 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/40 flex items-center justify-center">
                <AroraRobotLogo size={19} />
              </div>
              <div>
                <h3 className="text-xs font-semibold tracking-[0.08em] text-white uppercase">
                  Arora
                </h3>
                <p className="text-[10px] text-[#8E95A2]">AI Travel Assistant • Gemini</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  disabled={clearing || loading}
                  title="Remove chat history"
                  aria-label="Remove chat history"
                  className="p-1.5 rounded-md text-[#8E95A2] hover:text-red-300 hover:bg-white/5 disabled:opacity-45 transition-colors cursor-pointer"
                >
                  {clearing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              <Link
                to="/ai-studio/assistant"
                title="Open full AI Studio"
                className="p-1.5 rounded-md text-[#8E95A2] hover:text-[#C7AD85] hover:bg-white/5 transition-colors"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI chat"
                className="p-1.5 rounded-md text-[#8E95A2] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            data-lenis-prevent
            onWheel={(e) => e.stopPropagation()}
            className="p-4 space-y-3 max-h-[320px] overflow-y-auto overscroll-contain text-xs leading-relaxed [scrollbar-width:thin] [scrollbar-color:rgba(199,173,133,0.45)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#C7AD85]/35 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-[#C7AD85]/65"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-lg whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#C7AD85]/90 text-[#05080D] font-medium'
                      : msg.isError
                      ? 'bg-red-500/15 border border-red-500/30 text-red-200 backdrop-blur-sm'
                      : 'bg-white/[0.06] border border-white/12 text-[#F1F3F5] backdrop-blur-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-lg bg-white/[0.06] border border-white/12 text-[#B8BEC7] backdrop-blur-sm inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C7AD85]" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick-Ask Suggestions */}
          {messages.length <= 1 && (
            <div className="px-4 pb-2.5 flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  disabled={loading}
                  className="px-2.5 py-1 rounded-full bg-[#05080D] border border-white/15 hover:border-[#C7AD85]/60 text-[10.5px] text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#05080D]/45 backdrop-blur-md border-t border-white/10 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a travel question..."
              className="flex-1 h-9 px-3 rounded-lg bg-white/[0.06] border border-white/15 focus:border-[#C7AD85] focus:outline-none text-xs text-white placeholder:text-[#9CA3AF]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="h-9 px-3 rounded-lg bg-[#C7AD85] hover:bg-[#D5BE9A] disabled:opacity-45 text-[#05080D] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Launcher Pill with Pop-in Entrance on Load */}
      <div className="flex justify-end">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 0.35, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            reducedMotion
              ? { duration: 0.01 }
              : {
                  delay: 0,
                  type: 'spring',
                  stiffness: 460,
                  damping: 18,
                  mass: 0.75,
                }
          }
          className="relative"
        >
          {!reducedMotion && !isOpen && (
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: [0, 0.75, 0], scale: [0.95, 1.35, 1.55] }}
              transition={{ delay: 0.15, duration: 0.85, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 rounded-full border border-[#C7AD85]"
            />
          )}
          <motion.button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            whileHover={reducedMotion ? undefined : { scale: 1.05 }}
            whileTap={reducedMotion ? undefined : { scale: 0.94 }}
            aria-expanded={isOpen}
            aria-label={isOpen ? 'Close Arora AI Assistant' : 'Open Arora AI Assistant'}
            className="relative inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#05080D]/60 hover:bg-[#0B111A]/80 backdrop-blur-xl border border-[#C7AD85]/45 hover:border-[#C7AD85] text-[#F5F2EC] shadow-[0_14px_34px_rgba(0,0,0,0.55)] transition-colors duration-300 cursor-pointer"
          >
            {isOpen ? (
              <X className="w-4 h-4 text-[#C7AD85]" />
            ) : (
              <AroraRobotLogo size={18} />
            )}
            <span className="font-sans text-[10.5px] uppercase tracking-[0.2em] font-medium">
              {isOpen ? 'Close Arora' : 'Ask Arora'}
            </span>
          </motion.button>
        </motion.div>
      </div>
    </div>
  );
}
