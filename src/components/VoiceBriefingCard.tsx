
import { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  Square,
  Play,
  Pause,
  Loader2,
  AudioLines,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { VOICE_OPTIONS, type VoiceOption } from '../types';

interface VoiceBriefingCardProps {
  title: string;
  script: string;
  defaultVoice: VoiceOption;
  onVoiceChange?: (voice: VoiceOption) => void;
  styleHint?: string;
}

export function VoiceBriefingCard({
  title,
  script,
  defaultVoice,
  onVoiceChange,
}: VoiceBriefingCardProps) {
  const [voice, setVoice] = useState(String(defaultVoice));
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Load available system voices
  useEffect(() => {
    if (!('speechSynthesis' in window)) {
      setError('Text-to-speech is not supported by this browser.');
      return;
    }

    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);

      if (
        availableVoices.length > 0 &&
        !availableVoices.some((v) => v.name === voice)
      ) {
        const matchingVoice = availableVoices.find((v) =>
          v.name.toLowerCase().includes(String(defaultVoice).toLowerCase())
        );

        if (matchingVoice) {
          setVoice(matchingVoice.name);
        }
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener(
        'voiceschanged',
        loadVoices
      );
      window.speechSynthesis.cancel();
    };
  }, []);

  // Sync default voice
  useEffect(() => {
    setVoice(String(defaultVoice));
  }, [defaultVoice]);

  // Stop speech when the script changes or component unmounts
  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [script]);

  const stopPlayback = () => {
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setPlaying(false);
    setPaused(false);
  };

  const handleSpeak = () => {
    if (!script.trim()) return;

    setError('');

    if (!('speechSynthesis' in window)) {
      setError('Your browser does not support text-to-speech.');
      return;
    }

    // Pause current speech
    if (playing && !paused) {
      window.speechSynthesis.pause();
      setPaused(true);
      return;
    }

    // Resume paused speech
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
      return;
    }

    // Start a new speech session
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(script);

    const selectedVoice = voices.find((v) => v.name === voice);

    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang;
    } else {
      utterance.lang = 'en-US';
    }

    // Natural conversational delivery
    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => {
      setPlaying(true);
      setPaused(false);
      setError('');
    };

    utterance.onend = () => {
      setPlaying(false);
      setPaused(false);
      utteranceRef.current = null;
    };

    utterance.onerror = (event) => {
      if (event.error === 'canceled' || event.error === 'interrupted') {
        return;
      }

      setPlaying(false);
      setPaused(false);
      setError('Unable to generate speech. Please try again.');
      utteranceRef.current = null;
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const handleVoiceChange = (value: string) => {
    stopPlayback();
    setVoice(value);
    onVoiceChange?.(value as VoiceOption);
  };

  const voiceOptions =
    voices.length > 0
      ? voices
      : VOICE_OPTIONS.map((name) => ({
          name: String(name),
        } as SpeechSynthesisVoice));

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="cf-card p-5 space-y-4 overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <motion.span
            animate={
              playing && !paused
                ? { scale: [1, 1.08, 1] }
                : { scale: 1 }
            }
            transition={{
              duration: 1.2,
              repeat: playing && !paused ? Infinity : 0,
            }}
            className="h-10 w-10 rounded-xl bg-gb-gradient text-white grid place-items-center shrink-0"
          >
            <Volume2 className="w-4 h-4" />
          </motion.span>

          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI-powered text-to-speech briefing
            </p>
          </div>
        </div>

        {/* Voice selection */}
        <select
          value={voice}
          onChange={(e) => handleVoiceChange(e.target.value)}
          aria-label="Voice reader persona"
          className="cf-input px-2.5 py-1.5 text-xs font-medium max-w-full"
        >
          {voiceOptions.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name}
            </option>
          ))}
        </select>
      </div>

      {/* Animated voice visualizer */}
      <AnimatePresence>
        {playing && !paused && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 42 }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center justify-center gap-1 overflow-hidden rounded-xl bg-blue-50 dark:bg-blue-950/30"
          >
            <AudioLines className="w-4 h-4 text-blue-500 mr-2" />

            {Array.from({ length: 28 }).map((_, i) => (
              <motion.span
                key={i}
                className="w-1 rounded-full bg-blue-500"
                animate={{
                  height: [
                    5 + (i % 4) * 3,
                    12 + ((i * 7) % 20),
                    6 + (i % 3) * 4,
                  ],
                }}
                transition={{
                  duration: 0.45 + (i % 5) * 0.12,
                  repeat: Infinity,
                  repeatType: 'mirror',
                  ease: 'easeInOut',
                  delay: i * 0.025,
                }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Playback controls */}
      <div className="flex items-center gap-2 flex-wrap">
        <motion.button
          type="button"
          whileHover={{ scale: 1.035 }}
          whileTap={{ scale: 0.96 }}
          disabled={!script.trim()}
          onClick={handleSpeak}
          className="px-4 py-2 rounded-xl bg-gb-gradient text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:brightness-105 transition-all disabled:opacity-50"
        >
          {playing && !paused ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              Pause
            </>
          ) : paused ? (
            <>
              <Play className="w-3.5 h-3.5" />
              Resume
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Read Aloud
            </>
          )}
        </motion.button>

        <AnimatePresence>
          {(playing || paused) && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              type="button"
              onClick={stopPlayback}
              aria-label="Stop playback"
              className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-500 transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
            </motion.button>
          )}
        </AnimatePresence>

        <div className="ml-auto flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          {playing && !paused ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
              Speaking...
            </>
          ) : paused ? (
            'Paused'
          ) : (
            'Ready to listen'
          )}
        </div>
      </div>

      {/* Error message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="rounded-lg border border-red-500/30 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-600 dark:text-red-300"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Briefing text */}
      <motion.p
        layout
        className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-700/70"
      >
        {script}
      </motion.p>
    </motion.div>
  );
}
