import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get("file") as Blob | null;

    if (!audioFile) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    // Prefer the key the user configured in Settings > Integrations; fall back
    // to the server env var for deployments that set it globally instead.
    const supabase = createSupabaseServerClient();
    const { data: settings } = await supabase.from("settings").select("groq_api_key").maybeSingle();
    const groqKey = settings?.groq_api_key || process.env.GROQ_API_KEY;
    if (!groqKey) {
      return NextResponse.json(
        { error: "No Groq API key configured. Add one in Settings > Integrations, or set GROQ_API_KEY." },
        { status: 500 }
      );
    }

    const groqFormData = new FormData();
    groqFormData.append("file", audioFile, "recording.webm");
    groqFormData.append("model", "whisper-large-v3");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: groqFormData,
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: `Groq Whisper failed: ${errText}` }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json({ text: data.text });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Transcription error" }, { status: 500 });
  }
}
