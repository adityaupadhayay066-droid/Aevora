import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Loader2, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useScrollState } from '../../hooks/useScrollState';

const QUICK_QUESTIONS = [
  'Best time to visit Kashmir?',
  'Top 3 places in Udaipur',
  'Packing tips for Manali',
];

export default function LandingAIChatWidget() {
  const { isScrolled } = useScrollState(320);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! I am Aveora AI. Ask me any simple travel question — destinations, best seasons, packing tips, or trip ideas.',
    },
  ]);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);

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
        'Unable to reach Aveora AI right now. Make sure the backend server is running.';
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

  const bottomOffsetClass = isScrolled ? 'bottom-20 sm:bottom-22' : 'bottom-6 sm:bottom-8';

  return (
    <div className={`fixed right-5 sm:right-8 z-50 transition-all duration-300 ${bottomOffsetClass}`}>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Aveora AI Assistant Chat"
          data-lenis-prevent
          onWheel={(e) => e.stopPropagation()}
          className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[390px] rounded-xl bg-[#070B12]/50 backdrop-blur-2xl border border-[#C7AD85]/30 shadow-[0_24px_64px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#05080D]/45 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/40 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-[#C7AD85]" />
              </div>
              <div>
                <h3 className="text-xs font-semibold tracking-[0.06em] text-white uppercase">
                  Aveora AI Assistant
                </h3>
                <p className="text-[10px] text-[#8E95A2]">Instant Gemini Travel Q&amp;A</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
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
        </div>
      )}

      {/* Floating Launcher Pill */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Close Aveora AI Assistant' : 'Open Aveora AI Assistant'}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#05080D]/60 hover:bg-[#0B111A]/80 backdrop-blur-xl border border-[#C7AD85]/45 hover:border-[#C7AD85] text-[#F5F2EC] shadow-[0_14px_34px_rgba(0,0,0,0.55)] transition-all duration-300 cursor-pointer"
        >
          {isOpen ? (
            <X className="w-4 h-4 text-[#C7AD85]" />
          ) : (
            <MessageSquare className="w-4 h-4 text-[#C7AD85]" />
          )}
          <span className="font-sans text-[10.5px] uppercase tracking-[0.2em] font-medium">
            {isOpen ? 'Close AI' : 'Ask AI'}
          </span>
        </button>
      </div>
    </div>
  );
}
