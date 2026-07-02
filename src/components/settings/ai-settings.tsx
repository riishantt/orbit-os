"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bot, Key, Sparkles, Sliders, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { updateSettings } from "@/app/(app)/settings/actions";

const OPENROUTER_MODELS = [
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "NVIDIA: Nemotron 3 Ultra 550B (Free)" },
  { id: "anthropic/claude-3.5-sonnet", name: "Anthropic: Claude 3.5 Sonnet" },
  { id: "meta-llama/llama-3.1-405b-instruct", name: "Meta: Llama 3.1 405B Instruct" },
  { id: "google/gemini-2.5-pro", name: "Google: Gemini 2.5 Pro" },
  { id: "openai/gpt-4o", name: "OpenAI: GPT-4o" },
  { id: "mistralai/mistral-large", name: "Mistral: Large 2" },
];

interface AISettingsProps {
  initialSettings: Record<string, any>;
}

export function AISettings({ initialSettings }: AISettingsProps) {
  const [modelId, setModelId] = useState<string>(initialSettings.openrouter_model_id || "nvidia/nemotron-3-ultra-550b-a55b:free");
  const [openRouterKey, setOpenRouterKey] = useState<string>(initialSettings.openrouter_api_key || "REDACTED");
  const [groqKey, setGroqKey] = useState<string>(initialSettings.groq_api_key || "REDACTED");
  const [briefingStyle, setBriefingStyle] = useState<string>(initialSettings.briefing_style || "standard");
  const [reminderOffset, setReminderOffset] = useState<string>(String(initialSettings.default_reminder_offset || "15"));
  const [loading, setLoading] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateSettings({
        openrouter_model_id: modelId,
        openrouter_api_key: openRouterKey || null,
        groq_api_key: groqKey || null,
        briefing_style: briefingStyle,
        default_reminder_offset: Number(reminderOffset),
      });
      toast.success("AI preferences and API keys saved successfully");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save AI preferences");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-8 max-w-2xl">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Bot className="size-5 text-primary" />
          <span>AI Configuration</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Configure your LLM provider, voice transcription engine, and AI coaching behavior.
        </p>
      </div>

      {/* Models & Keys */}
      <div className="flex flex-col gap-4 border rounded-xl p-4 bg-card">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <Key className="size-4 text-primary" />
          <span>OpenRouter & Groq API Access</span>
        </h4>

        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel>Primary OpenRouter Model</FieldLabel>
            <Select value={modelId} onValueChange={(val) => val && setModelId(val)}>
              <SelectTrigger>
                <SelectValue placeholder="Select LLM Model" />
              </SelectTrigger>
              <SelectContent>
                {OPENROUTER_MODELS.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground mt-1">
              Orbit uses OpenRouter tool-calling to execute schedules, categorize tasks, and generate briefings.
            </p>
          </Field>

          <Field>
            <FieldLabel htmlFor="openrouter-key">OpenRouter API Key</FieldLabel>
            <Input
              id="openrouter-key"
              type="password"
              placeholder="sk-or-v1-..."
              value={openRouterKey}
              onChange={(e) => setOpenRouterKey(e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="groq-key">Groq API Key (Voice Whisper)</FieldLabel>
            <Input
              id="groq-key"
              type="password"
              placeholder="gsk_..."
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Used for ultra-fast audio transcription when capturing notes or giving verbal commands.
            </p>
          </Field>
        </FieldGroup>
      </div>

      {/* Behavior & Briefings */}
      <div className="flex flex-col gap-4 border rounded-xl p-4 bg-card">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <Sliders className="size-4 text-amber-500" />
          <span>Coaching & Briefing Preferences</span>
        </h4>

        <div className="flex items-center justify-between py-2 border-b">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Briefing Style</span>
            <span className="text-xs text-muted-foreground">Format of your daily morning AI briefing</span>
          </div>
          <Select value={briefingStyle} onValueChange={(val) => val && setBriefingStyle(val)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="compact">Compact (Bullet list)</SelectItem>
              <SelectItem value="standard">Standard (Overview + Flow)</SelectItem>
              <SelectItem value="detailed">Detailed (In-depth notes)</SelectItem>
              <SelectItem value="executive">Executive (High-level goals)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between py-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium flex items-center gap-1.5">
              <Bell className="size-4 text-primary" />
              <span>Default Reminder Offset</span>
            </span>
            <span className="text-xs text-muted-foreground">Minutes before scheduled time block to trigger push alerts</span>
          </div>
          <Select value={reminderOffset} onValueChange={(val) => val && setReminderOffset(val)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">At time block start</SelectItem>
              <SelectItem value="5">5 minutes before</SelectItem>
              <SelectItem value="15">15 minutes before</SelectItem>
              <SelectItem value="30">30 minutes before</SelectItem>
              <SelectItem value="60">1 hour before</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button type="submit" disabled={loading} className="self-start gap-2">
        <Sparkles className="size-4" />
        <span>{loading ? "Saving..." : "Save AI Configuration"}</span>
      </Button>
    </form>
  );
}
