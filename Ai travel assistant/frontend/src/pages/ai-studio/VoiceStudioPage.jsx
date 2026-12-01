import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Volume2, Send, Sparkles } from 'lucide-react';
import { aiStudioApi, AI_STUDIO_CAPABILITIES } from '../../services/api/aiStudioApi';
import {
  StudioSectionHeader,
  StudioErrorBanner,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Voice Studio (/ai-studio/voice)
 * Integrates user-triggered Web Speech API mic capture + text fallback,
 * POST /api/voice/listen, POST /api/voice/respond (en & hi only),
 * and browser SpeechSynthesis playback of spoken_reply.
 */
export default function VoiceStudioPage() {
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
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Voice Command Engine"
        title="Voice Studio"
        subtitle="Explicit user-triggered speech recognition and intent extraction via POST /api/voice/listen and POST /api/voice/respond."
      />

      <EstimateDisclaimer text="Backend /api/voice/respond supports English (en) and Hindi (hi) intent classification and returns text replies. Microphone capture and speech playback rely on browser Web Speech APIs with full text fallback." />

      <StudioErrorBanner message={errorMsg} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Mic & Text Controls */}
        <div className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-[#111A14] border border-white/10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase text-[#91B39A] block">
                Supported Language
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                {AI_STUDIO_CAPABILITIES.voice.supportedLanguages.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                      language === lang.code
                        ? 'bg-[#315B40] border-[#C4A77D]/50 text-[#F1F3ED]'
                        : 'bg-[#17221A] border-white/10 text-[#A6B1A7]'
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
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                isListening
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                  : 'bg-[#17221A] hover:bg-[#142219] border-[#C4A77D]/40 text-[#C4A77D]'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{isListening ? 'Stop Listening' : 'Start Microphone'}</span>
            </button>
          </div>

          <form onSubmit={handleProcessCommand} className="space-y-3">
            <label className="block text-[11px] font-mono uppercase text-[#A6B1A7]">
              Voice Transcript / Text Command Fallback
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
              className="glass-input w-full p-3.5 text-sm resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Show trains from Delhi to Patna',
                  'Track train 12301',
                  'Cheapest route to Mumbai',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setTranscript(sample)}
                    className="px-2.5 py-1 rounded-full bg-[#17221A] border border-white/10 text-[11px] text-[#A6B1A7] hover:text-white cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isProcessing || !transcript.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-[#C4A77D]" />
                <span>{isProcessing ? 'Processing...' : 'Run Command'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Parsed Intent & Audio Playback */}
        <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-[#17221A] border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase text-[#C4A77D] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Intent & Spoken Response
            </span>
            {voiceResult?.spoken_reply && (
              <button
                type="button"
                onClick={handleSpeakReply}
                className="px-3 py-1 rounded-lg bg-[#111A14] border border-[#C4A77D]/40 text-[11px] font-mono text-[#C4A77D] inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Play Audio</span>
              </button>
            )}
          </div>

          {!voiceResult ? (
            <p className="text-xs text-[#A6B1A7] leading-relaxed">
              Speak into your microphone or type a command to inspect the extracted travel intent, entities, and suggested action.
            </p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#111A14] border border-white/10">
                <span className="text-[10px] font-mono uppercase text-[#91B39A]">Spoken Reply</span>
                <p className="text-sm text-[#F1F3ED] mt-1">{voiceResult.spoken_reply}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#111A14] border border-white/10 font-mono space-y-1.5">
                <div>
                  <span className="text-[#A6B1A7]">Intent: </span>
                  <span className="text-[#C4A77D]">{voiceResult.intent}</span>
                </div>
                <div>
                  <span className="text-[#A6B1A7]">Entities: </span>
                  <span className="text-[#F1F3ED]">
                    {JSON.stringify(voiceResult.entities || {})}
                  </span>
                </div>
                <div>
                  <span className="text-[#A6B1A7]">Target Action: </span>
                  <span className="text-[#91B39A]">
                    {JSON.stringify(voiceResult.action || {})}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
