import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface UseSpeechRecognitionOptions {
  onFinalTranscript: (chunk: string) => void;
}

export function useSpeechRecognition({ onFinalTranscript }: UseSpeechRecognitionOptions) {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const activeLockRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!activeLockRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!activeLockRef.current) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          sum += data[i];
        }
        const normalized = Math.min(1, sum / (data.length * 100));
        setAudioLevel(normalized);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Visual audio meter is optional; SpeechRecognition handles permission reporting.
    }
  }, []);

  const stopListening = useCallback(() => {
    activeLockRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    stopAudioMeter();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      recognitionRef.current = null;
    }
  }, [stopAudioMeter]);

  const startListening = useCallback(() => {
    setMicError(null);

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError(
        'Speech recognition is not supported in this browser. You can type and submit your answers directly.'
      );
      return;
    }

    // Prevent multiple simultaneous microphone sessions
    if (activeLockRef.current || recognitionRef.current) {
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      activeLockRef.current = true;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        setIsListening(true);
        startAudioMeter();
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interim += text;
          }
        }

        setInterimTranscript(interim.trim());
        if (finalChunk.trim()) {
          onFinalRef.current(finalChunk.trim());
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const code = event.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setMicError(
            'Microphone permission was denied. Allow microphone access in your browser settings, or continue in text mode.'
          );
        } else if (code === 'audio-capture') {
          setMicError(
            'No microphone was detected. Connect a microphone or continue in text mode.'
          );
        } else if (code === 'network') {
          setMicError(
            'Voice transcription encountered a network interruption. You can retry or type your answer.'
          );
        } else if (code !== 'no-speech' && code !== 'aborted') {
          setMicError(`Voice input error (${code}). You can type your response below.`);
        }

        if (code !== 'no-speech') {
          activeLockRef.current = false;
          setIsListening(false);
          setInterimTranscript('');
          stopAudioMeter();
          recognitionRef.current = null;
        }
      };

      recognition.onend = () => {
        activeLockRef.current = false;
        setIsListening(false);
        setInterimTranscript('');
        stopAudioMeter();
        recognitionRef.current = null;
      };

      recognition.start();
    } catch (error) {
      activeLockRef.current = false;
      recognitionRef.current = null;
      stopAudioMeter();
      setIsListening(false);
      setMicError(
        error instanceof Error
          ? error.message
          : 'Unable to start microphone listening. Use text mode below.'
      );
    }
  }, [startAudioMeter, stopAudioMeter]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    micError,
    audioLevel,
    startListening,
    stopListening,
    clearMicError: () => setMicError(null),
  };
}
