"use client";

import { useState, useRef, useCallback } from "react";
import { toast } from "sonner";

export function useVoiceInput(onTranscribe: (text: string) => void) {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelRequestedRef = useRef(false);

  const startRecording = useCallback(async () => {
    cancelRequestedRef.current = false;

    // Check Web Speech API first for instant client-side recognition
    const SpeechRecognition =
      typeof window !== "undefined" &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        recognition.onstart = () => {
          setIsRecording(true);
          toast.info("Listening... Speak your command clearly.");
        };

        recognition.onresult = (event: any) => {
          if (cancelRequestedRef.current) return;
          const transcript = event.results[0][0].transcript;
          if (transcript) {
            onTranscribe(transcript);
            toast.success("Voice command transcribed!");
          }
        };

        recognition.onerror = (event: any) => {
          setIsRecording(false);
          recognitionRef.current = null;
          if (event.error !== "no-speech") {
            toast.error(`Speech recognition error: ${event.error}`);
          }
        };

        recognition.onend = () => {
          setIsRecording(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        recognition.start();
        return;
      } catch (err) {
        // Fallthrough to MediaRecorder + Groq Whisper
      }
    }

    // Fallback: MediaRecorder + Groq Whisper API
    if (typeof window !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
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

          toast.info("Transcribing audio via Groq Whisper...");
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
              toast.success("Transcribed!");
            } else {
              toast.error(data.error || "Failed to transcribe audio");
            }
          } catch {
            toast.error("Network error during transcription");
          }
        };

        mediaRecorder.start();
        setIsRecording(true);
        toast.info("Recording voice... Click the mic button again to transcribe, or cancel to discard.");
      } catch (err: any) {
        setIsRecording(false);
        toast.error("Microphone permission denied. Please allow microphone access in your browser settings.");
      }
    } else {
      toast.error("Microphone recording is not supported in this browser.");
    }
  }, [onTranscribe]);

  const stopRecording = useCallback(() => {
    cancelRequestedRef.current = false;
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const cancelRecording = useCallback(() => {
    cancelRequestedRef.current = true;

    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
      setIsRecording(false);
      toast.info("Transcription cancelled.");
      return;
    }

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
