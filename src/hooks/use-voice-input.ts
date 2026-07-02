"use client";

import { useState, useRef, useCallback } from "react";
import { toast } from "sonner";

// Deliberately does NOT use the Web Speech API (SpeechRecognition). Brave —
// the browser this project targets — blocks the Google cloud speech backend
// that API silently depends on unless the user manually opts in via
// brave://settings, which made recording unreliable (errored out almost
// immediately, so a "second tap to submit" often landed on a session that
// had already silently ended and looked like a cancel). MediaRecorder +
// server-side Whisper transcription has no such dependency and works the
// same in every Chromium-based browser.
export function useVoiceInput(onTranscribe: (text: string) => void) {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelRequestedRef = useRef(false);

  const startRecording = useCallback(async () => {
    cancelRequestedRef.current = false;

    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      streamRef.current = stream;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        setIsRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        if (cancelRequestedRef.current) {
          audioChunksRef.current = [];
          toast.info("Transcription cancelled.");
          return;
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size === 0) return;

        toast.info("Transcribing your voice...");
        try {
          const formData = new FormData();
          formData.append("file", audioBlob);

          const res = await fetch("/api/ai/transcribe", {
            method: "POST",
            body: formData,
          });

          const data = await res.json();
          if (res.ok && data.text) {
            onTranscribe(data.text);
          } else {
            toast.error(data.error || "Failed to transcribe audio");
          }
        } catch {
          toast.error("Network error during transcription");
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      toast.info("Listening... Tap the mic again when you're done.");
    } catch {
      setIsRecording(false);
      toast.error("Microphone permission denied. Please allow microphone access in your browser settings.");
    }
  }, [onTranscribe]);

  const stopRecording = useCallback(() => {
    cancelRequestedRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecording(false);
    }
  }, []);

  const cancelRecording = useCallback(() => {
    cancelRequestedRef.current = true;

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      audioChunksRef.current = [];
      setIsRecording(false);
      toast.info("Transcription cancelled.");
    }
  }, []);

  const toggleVoice = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  return {
    isRecording,
    toggleVoice,
    stopRecording,
    cancelRecording,
  };
}
