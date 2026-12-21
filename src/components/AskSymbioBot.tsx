import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  RotateCcw,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  failedPrompt?: string;
}

type VoiceState = 'idle' | 'recording' | 'transcribing';

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function createInitialMessage(): ChatMsg {
  return {
    id: 'init',
    role: 'assistant',
    text: "HEY, I'M SYMBIO! Type or tap the **mic** and speak in Hindi or English — your words will appear right inside the input box in English letters so you can edit and press Send.",
    timestamp: formatNowTime(),
  };
}

const QUICK_PROMPTS = [
  'CEA v22.0 math',
  'Edge kit BOM',
  'OTP security',
  'Carbon ledger',
  '7 industrial hubs',
  'CBAM & BRSR PDF',
];

const MAX_RECORD_SECONDS = 60;

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported?.(mime)) return mime;
  }
  return '';
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-extrabold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-[#120B38]/10 border border-[#120B38]/20 font-mono text-[10px] font-bold"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function stripMarkdownForSpeech(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export function AskSymbioBot() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [createInitialMessage()]);

  // Voice capture states
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>([0.2, 0.35, 0.5, 0.3, 0.2]);
  const [voiceNotice, setVoiceNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelRecordingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speechTimeoutRef = useRef<number | null>(null);

  const showNotice = (kind: 'ok' | 'err', text: string, ttlMs = 4500) => {
    setVoiceNotice({ kind, text });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setVoiceNotice(null), ttlMs);
  };

  const cleanupAudioHardware = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopTimerRef.current) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLevels([0.2, 0.35, 0.5, 0.3, 0.2]);
  };

  const stopSpeech = () => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (speechTimeoutRef.current) {
      window.clearTimeout(speechTimeoutRef.current);
      speechTimeoutRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speechSynthesis cancel errors
      }
    }
    setTtsLoadingId(null);
    setSpeakingId(null);
  };

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        if (voiceState === 'recording') {
          cancelRecordingRef.current = true;
          mediaRecorderRef.current?.stop();
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, voiceState]);

  useEffect(() => {
    return () => {
      cleanupAudioHardware();
      stopSpeech();
      ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      ttsCacheRef.current.clear();
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;
    stopSpeech();
    setVoiceNotice(null);
    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: formatNowTime(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply || 'Happy to help explore SymbioGrid!',
            timestamp: formatNowTime(),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: 'I hit a quick snag reaching the server—tap Retry or send your question again.',
            timestamp: formatNowTime(),
            failedPrompt: text,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Offline right now. Tap Retry once reconnected or check Solutions / Edge Kit tabs.',
          timestamp: formatNowTime(),
          failedPrompt: text,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const transcribeBlob = async (blob: Blob, mimeType: string) => {
    setVoiceState('transcribing');
    setVoiceNotice(null);
    try {
      const audioBase64 = await blobToBase64(blob);
      const resp = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64, mimeType }),
      });
      const data = (await resp.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!resp.ok || !data.text) {
        showNotice('err', data.error || 'Could not transcribe speech. Please try again.', 6000);
        return;
      }
      const transcribed = data.text.trim();
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcribed}` : transcribed));
      showNotice('ok', 'Voice transcribed in English letters — review & press Send!', 4500);
      window.setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          const len = inputRef.current.value.length;
          inputRef.current.setSelectionRange(len, len);
        }
      }, 40);
    } catch {
      showNotice('err', 'Network error while transcribing voice. Please try again.', 5500);
    } finally {
      setVoiceState('idle');
      setRecordSeconds(0);
    }
  };

  const startRecording = async () => {
    if (voiceState !== 'idle' || loading) return;
    stopSpeech();
    setVoiceNotice(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      showNotice('err', 'Microphone capture is unavailable in this browser context. Please type your query.', 6000);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const preferredMime = pickRecorderMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      cancelRecordingRef.current = false;
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const wasCancelled = cancelRecordingRef.current;
        const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        cleanupAudioHardware();

        if (wasCancelled) {
          setVoiceState('idle');
          setRecordSeconds(0);
          return;
        }
        if (blob.size < 400) {
          setVoiceState('idle');
          setRecordSeconds(0);
          showNotice('err', 'No audio captured. Hold/speak a bit longer and try again.', 4500);
          return;
        }
        void transcribeBlob(blob, mimeType);
      };

      // Live Web Audio waveform meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          const bins = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(bins);
            const sampled = [0, 3, 6, 9, 12].map((idx) => {
              const v = bins[idx] ?? 0;
              return Math.max(0.18, Math.min(1, v / 180));
            });
            setLevels(sampled);
            rafRef.current = window.requestAnimationFrame(tick);
          };
          rafRef.current = window.requestAnimationFrame(tick);
        }
      } catch {
        // Optional visual meter; recording continues normally
      }

      recorder.start(250);
      setVoiceState('recording');
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
      autoStopTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, MAX_RECORD_SECONDS * 1000);
    } catch (err) {
      cleanupAudioHardware();
      setVoiceState('idle');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        showNotice('err', 'Microphone permission denied. Allow mic access in browser settings and retry.', 6500);
      } else if (name === 'NotFoundError') {
        showNotice('err', 'No microphone detected on this device.', 5000);
      } else {
        showNotice('err', 'Could not start microphone recording. Please try again.', 5000);
      }
    }
  };

  const stopAndTranscribe = () => {
    cancelRecordingRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    cancelRecordingRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupAudioHardware();
      setVoiceState('idle');
      setRecordSeconds(0);
    }
  };

  const handleCopy = async (text: string, id: string) => {
    const clean = stripMarkdownForSpeech(text);
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(clean);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = clean;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedId(id);
      showNotice('ok', 'Copied answer to clipboard.', 2000);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1500);
    } else {
      showNotice('err', 'Copy was blocked by the browser. Select text manually.', 4000);
    }
  };

  const playCachedAudioUrl = async (url: string, id: string) => {
    const audio = new Audio(url);
    audioElRef.current = audio;
    audio.onended = () => {
      if (audioElRef.current === audio) {
        audioElRef.current = null;
      }
      setSpeakingId((curr) => (curr === id ? null : curr));
    };
    audio.onerror = () => {
      if (audioElRef.current === audio) {
        audioElRef.current = null;
      }
      setSpeakingId((curr) => (curr === id ? null : curr));
      showNotice('err', 'Audio playback failed in this browser.', 4000);
    };
    setSpeakingId(id);
    await audio.play();
  };

  const tryBrowserSpeechFallback = (cleanText: string, id: string): boolean => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    const voices = window.speechSynthesis.getVoices?.() || [];
    if (voices.length === 0) return false;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const preferred =
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
      voices[0];
    if (preferred) utterance.voice = preferred;
    utterance.lang = preferred?.lang || 'en-IN';
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingId((curr) => (curr === id ? null : curr));
    utterance.onerror = () => {
      setSpeakingId((curr) => (curr === id ? null : curr));
      showNotice('err', 'Browser audio readout could not start.', 4000);
    };
    setSpeakingId(id);
    // Delay slightly after cancel() to avoid Chromium silently dropping the new utterance.
    speechTimeoutRef.current = window.setTimeout(() => {
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeakingId(null);
      }
    }, 120);
    return true;
  };

  const handleSpeak = async (text: string, id: string) => {
    if (speakingId === id || ttsLoadingId === id) {
      stopSpeech();
      return;
    }
    stopSpeech();

    const cachedUrl = ttsCacheRef.current.get(id);
    if (cachedUrl) {
      try {
        await playCachedAudioUrl(cachedUrl, id);
        return;
      } catch {
        URL.revokeObjectURL(cachedUrl);
        ttsCacheRef.current.delete(id);
      }
    }

    const cleanText = stripMarkdownForSpeech(text).trim();
    if (!cleanText) return;

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setTtsLoadingId(id);

    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        setTtsLoadingId(null);
        const startedFallback = tryBrowserSpeechFallback(cleanText, id);
        if (!startedFallback) {
          showNotice('err', errData.error || 'Voice playback is unavailable right now.', 4500);
        }
        return;
      }

      const wavBlob = await resp.blob();
      if (wavBlob.size < 100) {
        throw new Error('Received empty audio.');
      }
      const objectUrl = URL.createObjectURL(wavBlob);
      ttsCacheRef.current.set(id, objectUrl);
      setTtsLoadingId(null);
      await playCachedAudioUrl(objectUrl, id);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setTtsLoadingId(null);
      const startedFallback = tryBrowserSpeechFallback(cleanText, id);
      if (!startedFallback) {
        showNotice('err', 'Could not play voice audio. Please tap Listen again.', 4500);
      }
    } finally {
      if (ttsAbortRef.current === controller) {
        ttsAbortRef.current = null;
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (voiceState === 'recording') {
      stopAndTranscribe();
      return;
    }
    void sendMessage(input);
  };

  const handleClose = () => {
    if (voiceState === 'recording') cancelRecording();
    stopSpeech();
    setOpen(false);
  };

  const handleReset = () => {
    stopSpeech();
    ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    ttsCacheRef.current.clear();
    setVoiceNotice(null);
    setMessages([createInitialMessage()]);
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 print:hidden">
      {open ? (
        <div
          role="dialog"
          aria-label="ASK SYMBIO AI Assistant"
          className={`symbio-reveal rounded-2xl bg-[#FFF8E7] text-[#120B38] border-4 border-[#120B38] overflow-hidden mood-comic-card flex flex-col transition-all duration-200 ${
            expanded
              ? 'w-[calc(100vw-2rem)] max-w-xl h-[min(82vh,680px)]'
              : 'w-[calc(100vw-2rem)] max-w-md max-h-[580px]'
          }`}
        >
          {/* Header */}
          <div className="bg-[#F8CA48] px-4 py-3 border-b-3 border-[#120B38] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#1A104F] border-2 border-[#120B38] flex items-center justify-center font-poster text-lg text-[#F8CA48]">
                S
              </div>
              <div>
                <div className="font-poster text-lg leading-none text-[#120B38]">HEY, I&apos;M SYMBIO!</div>
                <div className="text-[10px] font-bold text-[#7B141A] flex items-center gap-1.5 mt-0.5">
                  <span className="symbio-live-dot text-[#15803D] bg-[#15803D]" />
                  Voice (Hinglish / EN) · Live Guide
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? 'Compact chat view' : 'Expand chat view'}
                title={expanded ? 'Compact view' : 'Expand view'}
                className="hidden sm:inline-flex p-1.5 rounded-full bg-[#120B38]/15 text-[#120B38] hover:bg-[#120B38] hover:text-[#F8CA48] transition-colors"
              >
                {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset chat history"
                title="Reset chat"
                className="p-1.5 rounded-full bg-[#120B38]/15 text-[#120B38] hover:bg-[#120B38] hover:text-[#F8CA48] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close Symbio assistant"
                className="p-1.5 rounded-full bg-[#120B38] text-[#F8CA48] hover:bg-[#7B141A] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs bg-[#FDE9B6]/65 min-h-[190px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`group relative max-w-[92%] rounded-xl px-3.5 py-2.5 border-2 border-[#120B38] font-medium leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'ml-auto bg-[#1A104F] text-[#FFF8E7]'
                    : 'mr-auto bg-white text-[#120B38]'
                }`}
              >
                <div>{renderFormattedText(m.text)}</div>
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  {m.role === 'assistant' ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleCopy(m.text, m.id)}
                        aria-label="Copy answer"
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#7B141A]/80 hover:text-[#7B141A]"
                      >
                        {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedId === m.id ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSpeak(m.text, m.id)}
                        aria-label={
                          ttsLoadingId === m.id
                            ? 'Cancel loading audio'
                            : speakingId === m.id
                              ? 'Stop reading aloud'
                              : 'Read answer aloud'
                        }
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1A104F]/80 hover:text-[#1A104F]"
                      >
                        {ttsLoadingId === m.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin text-[#7B141A]" />
                            Loading...
                          </>
                        ) : speakingId === m.id ? (
                          <>
                            <VolumeX className="w-3 h-3 text-[#7B141A]" />
                            Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            Listen
                          </>
                        )}
                      </button>
                      {m.failedPrompt && (
                        <button
                          type="button"
                          onClick={() => void sendMessage(m.failedPrompt!)}
                          className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#7B141A] underline"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  ) : (
                    <span />
                  )}
                  <span
                    className={`text-[9px] font-mono ${
                      m.role === 'user' ? 'text-[#FDE9B6]/65' : 'text-[#120B38]/45'
                    }`}
                  >
                    {m.timestamp}
                  </span>
                </div>
              </div>
            ))}
            {loading && (
              <div className="mr-auto inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 bg-white border-2 border-[#120B38] font-bold text-[#1A104F]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing live plant data...
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Wrapped Quick Prompt Chips */}
          <div className="px-3 pt-2 pb-1.5 bg-[#FFF8E7] border-t-2 border-[#120B38]/15 flex flex-wrap gap-1.5 shrink-0">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => void sendMessage(qp)}
                disabled={loading || voiceState === 'recording'}
                className="px-2.5 py-1 rounded-full bg-[#CBA7F5] hover:bg-[#D2F27D] text-[#120B38] text-[10px] font-extrabold border border-[#120B38] whitespace-nowrap transition-transform hover:-translate-y-0.5 disabled:opacity-50"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Voice status / notice banner */}
          {voiceNotice && (
            <div
              role="status"
              className={`mx-2.5 mb-1 px-3 py-1.5 rounded-lg text-[10px] font-extrabold border flex items-center justify-between gap-2 shrink-0 ${
                voiceNotice.kind === 'ok'
                  ? 'bg-[#D2F27D]/60 border-[#120B38] text-[#120B38]'
                  : 'bg-[#F6B6A5]/70 border-[#7B141A] text-[#7B141A]'
              }`}
            >
              <span>{voiceNotice.text}</span>
              <button
                type="button"
                onClick={() => setVoiceNotice(null)}
                aria-label="Dismiss notice"
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Input / Live Voice Recorder Bar */}
          {voiceState === 'recording' ? (
            <div className="p-2.5 bg-[#FFF8E7] flex items-center gap-2 shrink-0">
              <div className="flex-1 flex items-center justify-between gap-2 rounded-full bg-[#7B141A] text-[#FFF8E7] border-2 border-[#120B38] px-3.5 py-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F8CA48] animate-ping" />
                  <span className="text-[11px] font-extrabold tracking-wide">
                    Listening... {formatSeconds(recordSeconds)}
                  </span>
                </div>
                <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
                  {levels.map((lv, idx) => (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-[#D2F27D] transition-all duration-75"
                      style={{ height: `${Math.max(4, Math.round(lv * 16))}px` }}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={cancelRecording}
                aria-label="Cancel voice recording"
                title="Cancel"
                className="w-9 h-9 rounded-full bg-[#FDE9B6] text-[#7B141A] border-2 border-[#120B38] flex items-center justify-center hover:bg-[#F6B6A5] shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={stopAndTranscribe}
                aria-label="Stop and transcribe voice"
                title="Stop & Transcribe"
                className="w-9 h-9 rounded-full bg-[#15803D] text-white border-2 border-[#120B38] flex items-center justify-center hover:bg-[#166534] shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>
          ) : voiceState === 'transcribing' ? (
            <div className="p-2.5 bg-[#FFF8E7] flex items-center gap-2 shrink-0">
              <div className="flex-1 flex items-center justify-center gap-2 rounded-full bg-[#1A104F] text-[#F8CA48] border-2 border-[#120B38] px-4 py-2 text-xs font-extrabold">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Transcribing to English / Hinglish...
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="px-2.5 pt-1.5 pb-2 bg-[#FFF8E7] shrink-0 space-y-1">
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type or tap mic (Hindi → English letters)..."
                  aria-label="Message SYMBIO assistant"
                  className="flex-1 rounded-full bg-white border-2 border-[#120B38] px-3.5 py-2 text-xs text-[#120B38] placeholder:text-[#120B38]/50 focus:outline-none focus:border-[#7B141A]"
                />
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  disabled={loading}
                  aria-label="Record voice message"
                  title="Speak Hindi or English (auto-types in English letters)"
                  className="w-9 h-9 rounded-full bg-[#F8CA48] text-[#120B38] border-2 border-[#120B38] flex items-center justify-center hover:bg-[#D2F27D] disabled:opacity-50 shrink-0 transition-transform hover:scale-105"
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                  className="w-9 h-9 rounded-full bg-[#7B141A] text-[#F8CA48] border-2 border-[#120B38] flex items-center justify-center hover:bg-[#120B38] disabled:opacity-50 shrink-0 transition-transform hover:scale-105"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <div className="px-2 text-[9px] font-bold text-[#120B38]/55 flex items-center justify-between">
                <span>Speak Hindi or English → pasted in English letters</span>
                <span>Enter to send</span>
              </div>
            </form>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open ASK SYMBIO AI Guide"
          className="symbio-flash-card group flex items-center gap-2 pl-2 pr-4 py-2 rounded-full bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] border-3 border-[#120B38] mood-ticket-shadow"
        >
          <div className="w-10 h-10 rounded-full bg-[#1A104F] border-2 border-[#120B38] flex items-center justify-center relative">
            <span className="font-poster text-xl text-[#F8CA48]">S</span>
            <span className="symbio-live-dot text-[#22C55E] bg-[#22C55E] absolute -top-0.5 -right-0.5 border border-[#120B38]" />
          </div>
          <div className="text-left leading-tight">
            <div className="font-poster text-sm tracking-wide">ASK SYMBIO</div>
            <div className="text-[10px] font-bold text-[#7B141A] flex items-center gap-1">
              <Mic className="w-2.5 h-2.5" />
              Voice &amp; AI Guide
            </div>
          </div>
        </button>
      )}
    </div>
  );
}
