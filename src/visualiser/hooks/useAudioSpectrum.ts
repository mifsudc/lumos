import { useCallback, useEffect, useRef, useState } from "react";
import type { SignalSnapshot } from "../../index.ts";

export type AudioSpectrum = NonNullable<SignalSnapshot["audioSpectrum"]>;

const fftSize = 4096;

export const useAudioSpectrum = () => {
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioSpectrum, setAudioSpectrum] = useState<AudioSpectrum | undefined>();
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const frequencyDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const selectAudioFile = useCallback((file: File) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);

    objectUrlRef.current = nextUrl;
    setAudioFileName(file.name);
    setAudioSpectrum(undefined);
    setAudioUrl(nextUrl);
    setAudioError(null);
  }, []);

  const clearAudioFile = useCallback(() => {
    audioElementRef.current?.pause();

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    objectUrlRef.current = null;
    setAudioFileName(null);
    setAudioSpectrum(undefined);
    setAudioUrl(null);
    setAudioError(null);
  }, []);

  const ensureAudioGraph = useCallback(async () => {
    const audioElement = audioElementRef.current;

    if (!audioElement) {
      return;
    }

    const AudioContextConstructor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioContextConstructor) {
      setAudioError("This browser does not support Web Audio.");
      return;
    }

    const audioContext =
      audioContextRef.current ?? new AudioContextConstructor();
    const analyser = analyserRef.current ?? audioContext.createAnalyser();

    analyser.fftSize = fftSize;
    analyser.smoothingTimeConstant = 0;

    if (!mediaSourceRef.current) {
      const mediaSource = audioContext.createMediaElementSource(audioElement);

      mediaSource.connect(analyser);
      analyser.connect(audioContext.destination);
      mediaSourceRef.current = mediaSource;
    }

    audioContextRef.current = audioContext;
    analyserRef.current = analyser;

    if (audioContext.state !== "running") {
      await audioContext.resume();
    }
  }, []);

  useEffect(() => {
    if (!audioUrl) {
      return undefined;
    }

    let animationFrameId = 0;

    const sample = () => {
      const audioElement = audioElementRef.current;
      const analyser = analyserRef.current;
      const audioContext = audioContextRef.current;

      if (audioElement?.paused || audioElement?.ended) {
        setAudioSpectrum(undefined);
      } else if (analyser && audioContext) {
        const frequencyData =
          frequencyDataRef.current?.length === analyser.frequencyBinCount
            ? frequencyDataRef.current
            : new Uint8Array(analyser.frequencyBinCount);

        frequencyDataRef.current = frequencyData;
        analyser.getByteFrequencyData(frequencyData);
        setAudioSpectrum({
          amplitudes: Array.from(frequencyData, (value) => value / 255),
          binWidthHz: audioContext.sampleRate / analyser.fftSize,
        });
      }

      animationFrameId = requestAnimationFrame(sample);
    };

    animationFrameId = requestAnimationFrame(sample);

    return () => cancelAnimationFrame(animationFrameId);
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }

      void audioContextRef.current?.close();
    };
  }, []);

  return {
    audioElementRef,
    audioError,
    audioFileName,
    audioSpectrum,
    audioUrl,
    clearAudioFile,
    ensureAudioGraph,
    selectAudioFile,
  };
};
