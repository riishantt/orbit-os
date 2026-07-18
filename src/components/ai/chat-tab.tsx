"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Send,
  Mic,
  X,
  Bot,
  User,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Play,
  ShieldAlert,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  processAIChatMessage,
  executePlanSteps,
  type ExecutionStep,
} from "@/app/(app)/ai/actions";
import { useVoiceInput } from "@/hooks/use-voice-input";

interface Message {
  id: string;
  role: "user" | "assistant" | "ai";
  content: string;
  executionPlan?: ExecutionStep[] | null;
  executed?: boolean;
}

export function ChatTab() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome-1",
      role: "ai",
      content:
        "Hello Rishant! I'm your Orbit AI assistant. I can restructure your categories, reschedule time blocks, capture tasks, and analyze your habits. What would you like to focus on today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [executingId, setExecutingId] = useState<string | null>(null);
  const { isRecording, toggleVoice, cancelRecording } = useVoiceInput((transcribed) => {
    setInput((prev) => (prev ? `${prev} ${transcribed}` : transcribed));
  });

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || loading) return;

    const userMsg: Message = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: text,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const res = await processAIChatMessage(
        text,
        messages.map((m) => ({ role: m.role, content: m.content }))
      );

      const aiMsg: Message = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: res.reply,
        executionPlan: res.executionPlan,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      toast.error("Failed to communicate with Orbit AI");
    } finally {
      setLoading(false);
    }
  };

  const handleExecutePlan = async (msgId: string, steps: ExecutionStep[]) => {
    setExecutingId(msgId);
    try {
      await executePlanSteps(steps);
      toast.success("Execution Plan executed successfully!");
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, executed: true } : m))
      );
    } catch {
      toast.error("Failed to execute plan steps");
    } finally {
      setExecutingId(null);
    }
  };

  return (
    <div className="flex flex-col h-[650px] border rounded-none bg-card overflow-hidden">
      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col gap-6">
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn(
              "flex gap-3.5 max-w-3xl",
              m.role === "user" ? "self-end flex-row-reverse" : "self-start"
            )}
          >
            <div
              className={cn(
                "size-8 rounded-none flex items-center justify-center shrink-0",
                m.role === "user" ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
              )}
            >
              {m.role === "user" ? <User className="size-4" /> : <Bot className="size-4" />}
            </div>

            <div className="flex flex-col gap-3 min-w-0">
              <div
                className={cn(
                  "p-4 rounded-none text-sm leading-relaxed",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-none font-medium"
                    : "bg-muted/50 text-foreground border rounded-tl-none"
                )}
              >
                {m.content}
              </div>

              {/* Execution Plan Card */}
              {m.executionPlan && m.executionPlan.length > 0 && (
                <div className="border rounded-none p-4 bg-background shadow-sm flex flex-col gap-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 text-primary">
                      <Layers className="size-3.5" />
                      AI Execution Plan
                    </span>
                    {m.executed ? (
                      <span className="inline-flex items-center gap-1 text-xs text-green-600 font-semibold">
                        <CheckCircle2 className="size-3.5" /> Executed
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-none bg-amber-500/10 text-amber-600 font-medium">
                        Requires Confirmation
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    {m.executionPlan.map((step, idx) => {
                      const isDestructive = step.tier === "destructive";
                      return (
                        <div
                          key={step.id}
                          className={cn(
                            "p-3 rounded-none border text-xs flex flex-col gap-1",
                            isDestructive
                              ? "bg-destructive/5 border-destructive/20 text-destructive"
                              : "bg-muted/40"
                          )}
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span>
                              Step {idx + 1}: {step.actionName}
                            </span>
                            <span
                              className={cn(
                                "text-[10px] px-1.5 py-0.2 rounded uppercase font-mono",
                                step.tier === "safe" && "bg-green-500/10 text-green-600",
                                step.tier === "structural" && "bg-blue-500/10 text-blue-600",
                                step.tier === "destructive" && "bg-destructive/20 text-destructive font-bold"
                              )}
                            >
                              {step.tier}
                            </span>
                          </div>
                          <p className="text-muted-foreground">{step.description}</p>
                        </div>
                      );
                    })}
                  </div>

                  {!m.executed && (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t mt-1">
                      {m.executionPlan.some((s) => s.tier === "destructive") && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-amber-600 border-amber-500/30 hover:bg-amber-500/10 gap-1.5 text-xs"
                          onClick={() => toast.info("Items soft-deleted instead of permanent purge")}
                        >
                          <ShieldAlert className="size-3.5" />
                          <span>Archive Instead</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => toast.info("Plan cancelled")}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleExecutePlan(m.id, m.executionPlan!)}
                        disabled={executingId === m.id}
                        className="gap-1.5 text-xs font-semibold"
                      >
                        <Play className="size-3.5 fill-current" />
                        <span>{executingId === m.id ? "Executing..." : "Confirm & Execute"}</span>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-3 items-center text-xs text-muted-foreground self-start pl-11 animate-pulse">
            <Sparkles className="size-4 text-primary" />
            <span>Orbit AI is thinking and formulating execution steps...</span>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <div className="sticky bottom-0 z-[60] p-3 md:p-4 border-t bg-background flex items-center gap-2 shadow-lg">
        {isRecording && (
          <Button
            type="button"
            variant="destructive"
            size="icon"
            onClick={cancelRecording}
            aria-label="Cancel transcription"
            title="Cancel transcription"
            className="rounded-none shrink-0"
          >
            <X className="size-4" />
          </Button>
        )}
        <Button
          type="button"
          variant={isRecording ? "destructive" : "outline"}
          size="icon"
          onClick={toggleVoice}
          className={cn("rounded-none shrink-0 transition-all", isRecording && "animate-pulse ring-4 ring-destructive/30")}
          title="Voice input via Web Speech / Groq Whisper"
        >
          <Mic className="size-4" />
        </Button>
        <Input
          placeholder="Ask AI to reschedule blocks, create category trees, or analyze habits..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          disabled={loading}
          className="rounded-none border shadow-sm h-10"
        />
        <Button
          type="button"
          onClick={() => handleSend()}
          disabled={!input.trim() || loading}
          className="rounded-none gap-2 shrink-0 h-10 px-4 font-semibold"
        >
          <Send className="size-4" />
          <span className="hidden sm:inline">Send</span>
        </Button>
      </div>
    </div>
  );
}
