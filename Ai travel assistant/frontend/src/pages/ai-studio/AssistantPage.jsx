import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Send, Copy, Check, Bookmark, Sparkles, BookOpen, Bot, User } from 'lucide-react';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import {
  StudioSectionHeader,
  StudioErrorBanner,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * AI Travel Assistant (/ai-studio/assistant)
 * Grounded in POST /api/chatbot/message (JSON response) & GET /api/chatbot/questions.
 */
export default function AssistantPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello! I am the Aveora AI Travel Assistant. Ask about verified train numbers, corridor routing, booking procedures, food recommendations, or travel guidance.',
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

  const bottomRef = useRef(null);
  const sentInitialRef = useRef(false);
  const { saveResult, appendSessionHistory } = useStudioStorage();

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
    return () => {
      cancelled = true;
    };
  }, []);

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
      const replyContent = data?.response || 'No response payload returned by /api/chatbot/message.';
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
      module: 'AI Assistant',
      title: msg.content.slice(0, 64),
      content: msg.content,
    });
    setSavedIds((prev) => ({ ...prev, [msg.id]: true }));
  };

  return (
    <div className="space-y-5">
      <StudioSectionHeader
        badge="Conversational Intelligence"
        title="AI Travel Assistant"
        subtitle="Direct chat connected to POST /api/chatbot/message (zero-hallucination deterministic rail lookup + Gemini / PyTorch intent fallback)."
        actions={
          <Link
            to="/ai-studio/knowledge"
            className="px-3 py-1.5 rounded-xl bg-[#17221A] hover:bg-[#142219] border border-white/10 text-xs text-[#D4DDD6] inline-flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>RAG Citations</span>
          </Link>
        }
      />

      <EstimateDisclaimer text="Note: /api/chatbot/message returns single-turn JSON responses (non-streaming) without document chunk citations. For source-excerpt retrieval, use RAG Knowledge Explorer." />

      <StudioErrorBanner message={errorMsg} />

      {/* Chat Transcript Surface */}
      <div className="rounded-2xl bg-[#111A14] border border-white/10 flex flex-col h-[58vh] min-h-[420px]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-[#17221A] border border-[#C4A77D]/30 flex items-center justify-center shrink-0 text-[#C4A77D]">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-[#315B40] text-[#F1F3ED] border border-[#91B39A]/30'
                      : 'bg-[#17221A] text-[#F1F3ED] border border-white/10'
                  }`}
                >
                  <div>{msg.content}</div>

                  {!isUser && msg.id !== 'welcome' && (
                    <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[#A6B1A7]">
                      <span>
                        {msg.confidence !== null
                          ? `Model confidence: ${Math.round(msg.confidence * 100)}%`
                          : 'Verified assistant response'}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-[#F1F3ED] cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#91B39A]" />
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
                          className="inline-flex items-center gap-1 hover:text-[#C4A77D] cursor-pointer"
                        >
                          <Bookmark className="w-3 h-3" />
                          <span>{savedIds[msg.id] ? 'Saved' : 'Save'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-[#142219] border border-white/10 flex items-center justify-center shrink-0 text-[#91B39A]">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-center gap-2 text-xs font-mono text-[#C4A77D] px-2">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span>Querying /api/chatbot/message...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Contextual Suggested Follow-ups */}
        {quickQuestions.length > 0 && (
          <div className="px-4 py-2.5 border-t border-white/8 bg-[#0B100D]/50 flex items-center gap-2 overflow-x-auto">
            <span className="text-[10px] font-mono text-[#A6B1A7] shrink-0">Suggested:</span>
            {quickQuestions.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => sendMessageText(q.question)}
                className="px-2.5 py-1 rounded-full bg-[#17221A] hover:bg-[#142219] border border-white/10 text-[11px] text-[#A6B1A7] hover:text-white shrink-0 cursor-pointer"
              >
                {q.question}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessageText(input);
          }}
          className="p-3 sm:p-4 border-t border-white/10 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about train #12801, routes between NDLS and BBS, or travel guidance..."
            aria-label="Message AI Travel Assistant"
            className="glass-input flex-1 h-11 px-3.5 text-sm"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="h-11 px-4 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
