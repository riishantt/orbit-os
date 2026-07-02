"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircleIcon } from "lucide-react";

type Mode = "setup" | "unlock";

function formatLockout(lockedUntil: string) {
  const ms = new Date(lockedUntil).getTime() - Date.now();
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export function PinGateForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  const digitsOnly = (value: string) => value.replace(/\D/g, "").slice(0, 8);

  function submit() {
    setError(null);

    if (mode === "setup" && pin !== confirmPin) {
      setError("PINs don't match.");
      return;
    }

    startTransition(async () => {
      const url = mode === "setup" ? "/api/auth/set-pin" : "/api/auth/verify-pin";
      const body = mode === "setup" ? { newPin: pin } : { pin };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        router.push("/");
        router.refresh();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (res.status === 429 && data.lockedUntil) {
        setError(`Too many failed attempts. Try again in ${formatLockout(data.lockedUntil)}.`);
      } else if (res.status === 401 && typeof data.attemptsRemaining === "number") {
        setError(`Incorrect PIN. ${data.attemptsRemaining} attempt(s) remaining.`);
      } else {
        setError(data.error ?? "Something went wrong.");
      }
      setPin("");
      setConfirmPin("");
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="pin">{mode === "setup" ? "Create a PIN" : "Enter your PIN"}</FieldLabel>
          <Input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={pin}
            onChange={(e) => setPin(digitsOnly(e.target.value))}
            maxLength={8}
          />
          <FieldDescription>4-8 digits.</FieldDescription>
        </Field>

        {mode === "setup" && (
          <Field>
            <FieldLabel htmlFor="confirm-pin">Confirm PIN</FieldLabel>
            <Input
              id="confirm-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={confirmPin}
              onChange={(e) => setConfirmPin(digitsOnly(e.target.value))}
              maxLength={8}
            />
          </Field>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>Couldn&apos;t unlock Orbit</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Field>
          <Button
            type="submit"
            disabled={
              isPending ||
              pin.length < 4 ||
              (mode === "setup" && confirmPin.length < 4)
            }
          >
            {mode === "setup" ? "Set PIN" : "Unlock"}
          </Button>
          <FieldError />
        </Field>
      </FieldGroup>
    </form>
  );
}
