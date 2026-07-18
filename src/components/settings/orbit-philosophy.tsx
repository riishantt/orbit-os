"use client";

import { useState, useEffect } from "react";
import { Sparkles, ShieldCheck, Pencil, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { getOrbitPhilosophy, updateOrbitPhilosophy } from "@/app/(app)/settings/philosophy-actions";
import { DEFAULT_PHILOSOPHY_TEXT } from "@/lib/orbit-philosophy";

interface PrincipleItem {
  title: string;
  desc: string;
}

interface ParsedSection {
  type: "principles" | "safety" | "heading" | "paragraph";
  title?: string;
  items?: (PrincipleItem | string)[];
  text?: string;
}

function parsePhilosophyContent(rawText: string): ParsedSection[] {
  const lines = rawText.split("\n");
  const sections: ParsedSection[] = [];
  let currentPrinciples: PrincipleItem[] = [];
  let currentSafetyItems: string[] = [];
  let currentSafetyTitle = "Four Layers of Safety";
  let inSafetySection = false;

  const flushPrinciples = () => {
    if (currentPrinciples.length > 0) {
      sections.push({ type: "principles", items: [...currentPrinciples] });
      currentPrinciples = [];
    }
  };

  const flushSafety = () => {
    if (currentSafetyItems.length > 0) {
      sections.push({
        type: "safety",
        title: currentSafetyTitle,
        items: [...currentSafetyItems],
      });
      currentSafetyItems = [];
      inSafetySection = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      continue;
    }

    // Check for headings
    if (line.startsWith("#")) {
      flushPrinciples();
      flushSafety();
      const cleanHeading = line.replace(/^#+\s*/, "").trim();

      if (cleanHeading.toLowerCase().includes("safety") || cleanHeading.toLowerCase().includes("layers")) {
        inSafetySection = true;
        currentSafetyTitle = cleanHeading;
      } else if (cleanHeading.toLowerCase() === "core principles" || cleanHeading.toLowerCase() === "the orbit philosophy") {
        // Skip default intro headings if present
      } else {
        sections.push({ type: "heading", text: cleanHeading });
      }
      continue;
    }

    // Numbered lists (e.g., 1. Confirmation...)
    const numMatch = line.match(/^\d+[\.\)]\s+(.*)$/);
    if (numMatch) {
      flushPrinciples();
      inSafetySection = true;
      currentSafetyItems.push(numMatch[1].trim());
      continue;
    }

    // Bullet points (e.g., - **Title.** Desc or * Title — Desc)
    const bulletMatch = line.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      flushSafety();
      const bulletContent = bulletMatch[1].trim();

      // Try to match bold title: **Title** Desc or **Title.** Desc
      const boldMatch = bulletContent.match(/^\*\*(.+?)\*\*\s*(.*)$/);
      if (boldMatch) {
        currentPrinciples.push({
          title: boldMatch[1].trim(),
          desc: boldMatch[2].trim(),
        });
      } else {
        // Try split by em-dash or dash or colon if title-like
        const splitMatch = bulletContent.match(/^([^:—–]{3,50})[:—–]\s+(.*)$/);
        if (splitMatch) {
          currentPrinciples.push({
            title: splitMatch[1].trim(),
            desc: splitMatch[2].trim(),
          });
        } else {
          currentPrinciples.push({
            title: "",
            desc: bulletContent,
          });
        }
      }
      continue;
    }

    // Regular paragraphs
    flushPrinciples();
    flushSafety();
    sections.push({ type: "paragraph", text: line });
  }

  flushPrinciples();
  flushSafety();

  return sections;
}

export function OrbitPhilosophy() {
  const [content, setContent] = useState<string>(DEFAULT_PHILOSOPHY_TEXT);
  const [editDraft, setEditDraft] = useState<string>("");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getOrbitPhilosophy()
      .then((res) => {
        if (res) {
          setContent(res);
        }
      })
      .catch((err) => {
        console.error("Failed to load philosophy content:", err);
      });
  }, []);

  const handleStartEdit = () => {
    setEditDraft(content);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditDraft("");
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateOrbitPhilosophy(editDraft);
      setContent(editDraft);
      setIsEditing(false);
      toast.success("Orbit Philosophy updated successfully");
    } catch (error: any) {
      toast.error(error?.message || "Failed to save philosophy");
    } finally {
      setIsSaving(false);
    }
  };

  const sections = parsePhilosophyContent(content);

  return (
    <div className="flex flex-col gap-8 max-w-3xl">
      <div className="flex items-start justify-between border-b pb-4 gap-4">
        <div>
          <h3 className="text-xl font-bold flex items-center gap-2 text-foreground">
            <Sparkles className="size-5 text-primary" />
            <span>The Orbit Philosophy</span>
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            Core principles guiding the design and AI interaction model of your personal operating system.
          </p>
        </div>
        {!isEditing && (
          <Button onClick={handleStartEdit} variant="outline" size="sm" className="gap-2 shrink-0">
            <Pencil className="size-4" />
            <span>Edit</span>
          </Button>
        )}
      </div>

      {isEditing ? (
        <div className="flex flex-col gap-4">
          <Textarea
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            placeholder="Write your philosophy principles..."
            className="min-h-[380px] font-mono text-xs leading-relaxed p-4"
          />
          <div className="flex items-center gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="gap-1.5"
            >
              <Check className="size-4" />
              <span>{isSaving ? "Saving..." : "Save"}</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {sections.map((sec, secIdx) => {
            if (sec.type === "principles" && sec.items) {
              return (
                <div key={secIdx} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(sec.items as PrincipleItem[]).map((p, idx) => (
                    <Card key={idx} className="flex flex-col gap-1.5 rounded-none border border-border/70 p-4 bg-card/60 shadow-none ring-0">
                      {p.title ? (
                        <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
                          <span className="size-2 rounded-none bg-primary shrink-0" />
                          <span>{p.title}</span>
                        </h4>
                      ) : null}
                      <p className="text-xs text-muted-foreground leading-relaxed">{p.desc}</p>
                    </Card>
                  ))}
                </div>
              );
            }
            if (sec.type === "safety" && sec.items) {
              return (
                <div key={secIdx} className="rounded-none border border-primary/30 bg-primary/5 p-5 flex flex-col gap-3">
                  <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                    <ShieldCheck className="size-4 text-primary" />
                    <span>{sec.title || "Four Layers of Safety"}</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-muted-foreground">
                    {(sec.items as string[]).map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="font-bold text-foreground">{idx + 1}.</span>
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
            if (sec.type === "heading") {
              return (
                <h4 key={secIdx} className="font-bold text-base text-foreground mt-2">
                  {sec.text}
                </h4>
              );
            }
            return (
              <p key={secIdx} className="text-sm text-muted-foreground leading-relaxed">
                {sec.text}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
