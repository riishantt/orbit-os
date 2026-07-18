import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PinGateForm } from "@/components/auth/pin-gate-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function UnlockPage() {
  const supabase = createSupabaseServerClient();
  const { data: settings } = await supabase
    .from("settings")
    .select("pin_hash")
    .single();

  const mode = settings?.pin_hash ? "unlock" : "setup";

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Orbit</CardTitle>
          <CardDescription>
            {mode === "setup"
              ? "Set a PIN to protect your Orbit."
              : "Enter your PIN to continue."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PinGateForm mode={mode} />
        </CardContent>
      </Card>
    </div>
  );
}
