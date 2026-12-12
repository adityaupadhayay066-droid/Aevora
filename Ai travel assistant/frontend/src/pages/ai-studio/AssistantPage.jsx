import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Send, Copy, Check, Bookmark, BookOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioErrorBanner,
  EstimateDisclaimer,
  AtelierEmblem,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * 02 / Concierge Assistant (/ai-studio/assistant)
 * Grounded strictly in POST /api/chatbot/message (JSON response) & GET /api/chatbot/questions.
 */
export default function AssistantPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Welcome to the Aveora Concierge Salon. Inquire regarding verified train numbers, corridor routing, booking procedures, or regional culinary guidance.',
      confidence: null,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState(initialQuery);
  const [quickQuestions, setQuickQuestions] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [savedIds, setSavedIds] = useState({});

  const pageRef = useRef(null);
  const bottomRef = useRef(null);
  const sentInitialRef = useRef(false);
  const { saveResult, appendSessionHistory } = useStudioStorage();

  useAtelierReveal(pageRef, []);

  useEffect(() => {
    let cancelled = false;
    aiStudioApi
      .getCommonQuestions()
      .then((res) => {
        if (!cancelled && Array.isArray(res)) {
          setQuickQuestions(res);
        }
      })
      .catch(() => {});

    if (isAuthenticated) {
      aiStudioApi
        .getChatHistory()
        .then((res) => {
          if (cancelled) return;
          const rows = Array.isArray(res?.history) ? res.history : Array.isArray(res) ? res : [];
          if (rows.length > 0) {
            const hydrated = rows
              .slice(0, 10)
              .reverse()
              .flatMap((entry) => [
                {
                  id: `db-u-${entry.id}`,
                  role: 'user',
                  content: entry.message,
                  createdAt: entry.created_at,
                },
                {
                  id: `db-a-${entry.id}`,
                  role: 'assistant',
                  content: entry.response,
                  confidence: null,
                  createdAt: entry.created_at,
                },
              ]);
            setMessages((prev) => [prev[0], ...hydrated]);
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const sendMessageText = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || isSending) return;

    setErrorMsg('');
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsSending(true);

    try {
      const data = await aiStudioApi.sendChatMessage(text);
      const replyContent =
        data?.response || 'No response payload returned by /api/chatbot/message.';
      const botMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: replyContent,
        confidence: typeof data?.confidence === 'number' ? data.confidence : null,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
      appendSessionHistory({
        module: 'assistant',
        prompt: text,
        response: replyContent,
      });
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'Unable to reach /api/chatbot/message. Verify that the Express backend is running.'
      );
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (initialQuery && !sentInitialRef.current) {
      sentInitialRef.current = true;
      sendMessageText(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSave = (msg) => {
    saveResult({
      module: 'Concierge Assistant',
      title: msg.content.slice(0, 64),
      content: msg.content,
    });
    setSavedIds((prev) => ({ ...prev, [msg.id]: true }));
  };

  return (
    <div ref={pageRef} className="space-y-6">
      <StudioSectionHeader
        indexLabel="02 / Concierge Assistant"
        title={
          <>
            Concierge <span className="italic text-[#C7AD85]">Dialogue</span>
          </>
        }
        subtitle="Direct transit dialogue connected to POST /api/chatbot/message (zero-hallucination deterministic rail lookup with Gemini and PyTorch intent fallback)."
        actions={
          <Link
            to="/ai-studio/knowledge"
            className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-2"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Archive RAG</span>
          </Link>
        }
      />

      <EstimateDisclaimer text="Notice: /api/chatbot/message returns single-turn JSON responses (non-streaming) without document chunk citations. Consult Archive RAG Explorer for source-excerpt retrieval." />

      <StudioErrorBanner message={errorMsg} />

      {/* Architectural Transcript Surface */}
      <div
        data-atelier-row
        className="rounded-lg bg-[#0B111A]/70 border atelier-hairline flex flex-col h-[58vh] min-h-[420px]"
      >
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  {!isUser && <AtelierEmblem className="w-3 h-3 text-[#C7AD85]" />}
                  <span className="atelier-kicker text-[#C7AD85]">
                    {isUser ? 'Patron Inquiry' : 'Aveora Concierge'}
                  </span>
                </div>

                <div
                  className={`max-w-[88%] sm:max-w-[74%] rounded-lg px-5 py-4 text-xs sm:text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-[#0F1724] text-[#F5F3EF] border border-[#C7AD85]/60'
                      : 'bg-[#060A10]/90 text-[#F5F3EF] border atelier-hairline'
                  }`}
                >
                  <div>{msg.content}</div>

                  {!isUser && msg.id !== 'welcome' && (
                    <div className="mt-3 pt-2.5 border-t atelier-hairline flex flex-wrap items-center justify-between gap-3 text-[10px] font-mono tabular-nums uppercase tracking-[0.18em] text-[#858D99]">
                      <span>
                        {msg.confidence !== null
                          ? `Confidence: ${Math.round(msg.confidence * 100)}%`
                          : 'Verified Concierge Dispatch'}
                      </span>

                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1.5 hover:text-[#F5F3EF] cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#B8BEC7]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSave(msg)}
                          className="inline-flex items-center gap-1.5 hover:text-[#C7AD85] cursor-pointer"
                        >
                          <Bookmark className="w-3 h-3" />
                          <span>{savedIds[msg.id] ? 'Saved' : 'Archive'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-center gap-2.5 text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C7AD85] animate-pulse" />
              <span>Consulting /api/chatbot/message...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggested Inquiries */}
        {quickQuestions.length > 0 && (
          <div className="px-5 py-3 border-t atelier-hairline bg-[#060A10]/60 flex items-center gap-4 overflow-x-auto">
            <span className="atelier-kicker shrink-0">Suggested</span>
            {quickQuestions.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => sendMessageText(q.question)}
                className="atelier-underline text-[11px] text-[#858D99] hover:text-[#F5F3EF] shrink-0 py-0.5 cursor-pointer"
              >
                {q.question}
              </button>
            ))}
          </div>
        )}

        {/* Architectural Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessageText(input);
          }}
          className="p-3 sm:p-4 border-t atelier-hairline bg-[#060A10]/80 flex items-stretch gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask regarding train #12801, routes between NDLS and BBS, or travel etiquette..."
            aria-label="Message Concierge Assistant"
            className="atelier-input flex-1 h-11 px-4 text-sm"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="atelier-btn-ivory h-11 px-6 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <span>Inquire</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
