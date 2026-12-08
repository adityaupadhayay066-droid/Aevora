import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Mic, MicOff, Volume2, Send, ArrowRight } from 'lucide-react';
import { aiStudioApi, AI_STUDIO_CAPABILITIES } from '../../services/api/aiStudioApi';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioErrorBanner,
  EstimateDisclaimer,
  AtelierEmblem,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * 08 / Voice Salon (/ai-studio/voice)
 * Explicit user-triggered Web Speech API capture + text fallback,
 * POST /api/voice/listen, POST /api/voice/respond (en & hi only),
 * and browser SpeechSynthesis playback.
 */
export default function VoiceStudioPage() {
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

  const [language, setLanguage] = useState('en');
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [voiceResult, setVoiceResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const recognitionRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleMic = () => {
    setErrorMsg('');
    if (!SpeechRecognitionAPI) {
      setErrorMsg('Browser SpeechRecognition API is not supported here. Use the text command input below.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event) => {
        const text = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join(' ');
        setTranscript(text);
      };
      recognition.onerror = (event) => {
        setIsListening(false);
        setErrorMsg(`Microphone error: ${event.error || 'Permission denied or unavailable.'}`);
      };
      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMsg('Unable to start microphone capture. Check browser permissions or use text fallback.');
    }
  };

  const handleProcessCommand = async (e) => {
    e.preventDefault();
    const clean = transcript.trim();
    if (!clean) return;

    setIsProcessing(true);
    setErrorMsg('');

    try {
      await aiStudioApi.listenVoice(clean).catch(() => {});
      const data = await aiStudioApi.respondVoice({ text: clean, language });
      setVoiceResult(data);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'Failed to process voice command via /api/voice/respond.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSpeakReply = () => {
    if (!voiceResult?.spoken_reply) return;
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setErrorMsg('Browser SpeechSynthesis playback is not supported.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(voiceResult.spoken_reply);
    utter.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  return (
    <div ref={pageRef} className="space-y-7">
      <StudioSectionHeader
        indexLabel="08 / Voice Salon"
        title={
          <>
            Spoken <span className="italic text-[#C7AD85]">Intent</span>
          </>
        }
        subtitle="Explicit user-triggered speech recognition and intent extraction via POST /api/voice/listen and POST /api/voice/respond."
      />

      <EstimateDisclaimer text="Backend /api/voice/respond supports English (en) and Hindi (hi) intent classification and returns text replies. Microphone capture and speech playback rely on browser Web Speech APIs with full text fallback." />

      <StudioErrorBanner message={errorMsg} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Mic & Text Input */}
        <div
          data-atelier-row
          className="lg:col-span-7 p-6 rounded-lg bg-[#0B111A] border atelier-hairline space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b atelier-hairline">
            <div>
              <span className="atelier-kicker block mb-2">Language Channel</span>
              <div className="flex items-center gap-3">
                {AI_STUDIO_CAPABILITIES.voice.supportedLanguages.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    data-active={language === lang.code ? 'true' : 'false'}
                    className={`atelier-underline pb-1 text-xs uppercase tracking-[0.18em] cursor-pointer ${
                      language === lang.code ? 'text-[#F5F3EF]' : 'text-[#858D99] hover:text-[#F5F3EF]'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMic}
              className={`px-4 py-2.5 rounded-lg text-[10.5px] uppercase tracking-[0.18em] font-semibold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                isListening
                  ? 'bg-[#1B1212] border-[#9E5A5A] text-[#E4B8B8]'
                  : 'atelier-btn-brass'
              }`}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isListening ? 'Stop Listening' : 'Engage Mic'}</span>
            </button>
          </div>

          <form onSubmit={handleProcessCommand} className="space-y-4">
            <label className="atelier-kicker block">
              Transcript / Command Fallback
            </label>
            <textarea
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={
                language === 'hi'
                  ? 'उदाहरण: दिल्ली से पटना के लिए ट्रेन दिखाओ'
                  : 'Example: "Show trains from Delhi to Patna" or "Track train 12301"'
              }
              className="atelier-input w-full p-4 text-sm resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-3">
                {[
                  'Show trains from Delhi to Patna',
                  'Track train 12301',
                  'Cheapest route to Mumbai',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setTranscript(sample)}
                    className="atelier-underline text-[11px] text-[#858D99] hover:text-[#F5F3EF] py-0.5 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isProcessing || !transcript.trim()}
                className="atelier-btn-ivory px-6 py-2.5 disabled:opacity-45 inline-flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isProcessing ? 'Processing...' : 'Dispatch'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Intent & Audio Playback */}
        <div
          data-atelier-row
          className="lg:col-span-5 p-6 rounded-lg bg-[#0B111A] border atelier-hairline space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b atelier-hairline">
            <span className="atelier-kicker text-[#C7AD85] flex items-center gap-2">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C7AD85]" />
              Intent & Spoken Reply
            </span>
            {voiceResult?.spoken_reply && (
              <button
                type="button"
                onClick={handleSpeakReply}
                className="atelier-btn-brass px-3 py-1 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3 h-3" />
                <span>Speak</span>
              </button>
            )}
          </div>

          {!voiceResult ? (
            <p className="text-xs text-[#858D99] leading-relaxed">
              Engage the microphone or enter a command to inspect the extracted travel intent, entities, and suggested navigation action.
            </p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-lg bg-[#060A10] border atelier-hairline">
                <span className="atelier-kicker text-[#B8BEC7] block mb-1">Spoken Reply</span>
                <p className="font-atelier text-xl font-light text-[#F5F3EF]">{voiceResult.spoken_reply}</p>
              </div>

              <div className="p-4 rounded-lg bg-[#060A10] border atelier-hairline font-mono space-y-1.5 text-[11px]">
                <div>
                  <span className="text-[#858D99]">Intent: </span>
                  <span className="text-[#C7AD85]">{voiceResult.intent}</span>
                </div>
                <div>
                  <span className="text-[#858D99]">Entities: </span>
                  <span className="text-[#F5F3EF]">{JSON.stringify(voiceResult.entities || {})}</span>
                </div>
                <div>
                  <span className="text-[#858D99]">Action: </span>
                  <span className="text-[#B8BEC7]">{JSON.stringify(voiceResult.action || {})}</span>
                </div>
                {(() => {
                  const intent = String(voiceResult.intent || '').toLowerCase();
                  const actionTarget =
                    intent.includes('track')
                      ? '/dashboard/tracking'
                      : intent.includes('book')
                      ? '/explore'
                      : intent.includes('hotel') || intent.includes('stay')
                      ? '/dashboard/hotels'
                      : '/plan';
                  return (
                    <div className="pt-2">
                      <Link
                        to={actionTarget}
                        className="inline-flex items-center gap-1.5 text-[#C7AD85] hover:text-[#F5F3EF] underline"
                      >
                        <span>Open Recommended Route ({actionTarget})</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
