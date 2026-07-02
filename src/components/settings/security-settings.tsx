"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ShieldAlert, Lock, Trash2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { resetWholeProjectToCleanSlate } from "@/app/(app)/settings/actions";

export function SecuritySettings() {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [loading, setLoading] = useState(false);

  const [pinEnabled, setPinEnabled] = useState(true);
  const [autoLockTimeout, setAutoLockTimeout] = useState("0"); // 0 = immediate
  const [trashRetention, setTrashRetention] = useState("30");

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPin || newPin !== confirmPin) {
      toast.error("New PINs do not match");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/set-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, pin: newPin }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update PIN");
      }

      toast.success("Security PIN updated successfully");
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
    } catch (err: any) {
      toast.error(err?.message || "Failed to change PIN");
    } finally {
      setLoading(false);
    }
  };

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleResetProject = async () => {
    setResetting(true);
    try {
      await resetWholeProjectToCleanSlate();
      toast.success("Project reset to Clean Slate! All tasks, habits, goals, and memories cleared.");
      setResetConfirmOpen(false);
    } catch {
      toast.error("Failed to reset project");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 max-w-2xl">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Lock className="size-5 text-primary" />
          <span>PIN Gate Security</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Single-user PIN authentication protects your personal life operating system.
        </p>
      </div>

      {/* Change PIN Form */}
      <form onSubmit={handleChangePin} className="flex flex-col gap-4 border rounded-xl p-4 bg-card">
        <h4 className="font-semibold text-sm">Change Security PIN</h4>
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel htmlFor="current-pin">Current PIN</FieldLabel>
            <Input
              id="current-pin"
              type="password"
              placeholder="Enter current PIN"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              required
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="new-pin">New PIN</FieldLabel>
              <Input
                id="new-pin"
                type="password"
                placeholder="4+ digits or passphrase"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                required
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="confirm-pin">Confirm New PIN</FieldLabel>
              <Input
                id="confirm-pin"
                type="password"
                placeholder="Repeat new PIN"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                required
              />
            </Field>
          </div>
        </FieldGroup>

        <Button type="submit" disabled={loading} className="self-start mt-2">
          {loading ? "Updating..." : "Update PIN"}
        </Button>
      </form>

      {/* Preferences */}
      <div className="flex flex-col gap-4 border rounded-xl p-4 bg-card">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <ShieldAlert className="size-4 text-amber-500" />
          <span>Lockout & Auto-Lock Preferences</span>
        </h4>

        <div className="flex items-center justify-between py-2 border-b">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Enable PIN Lock</span>
            <span className="text-xs text-muted-foreground">Require PIN verification when launching Orbit</span>
          </div>
          <Switch checked={pinEnabled} onCheckedChange={setPinEnabled} />
        </div>

        <div className="flex items-center justify-between py-2 border-b">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Auto-Lock Timeout</span>
            <span className="text-xs text-muted-foreground">Automatically lock session after inactivity</span>
          </div>
          <Select value={autoLockTimeout} onValueChange={(val) => val && setAutoLockTimeout(val)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Lock immediately</SelectItem>
              <SelectItem value="5">After 5 minutes</SelectItem>
              <SelectItem value="15">After 15 minutes</SelectItem>
              <SelectItem value="30">After 30 minutes</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between py-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium flex items-center gap-1.5">
              <Trash2 className="size-4 text-destructive" />
              <span>Trash Auto-Cleanup</span>
            </span>
            <span className="text-xs text-muted-foreground">Retention period before soft-deleted items are purged</span>
          </div>
          <Select value={trashRetention} onValueChange={(val) => val && setTrashRetention(val)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">30 days</SelectItem>
              <SelectItem value="60">60 days</SelectItem>
              <SelectItem value="90">90 days</SelectItem>
              <SelectItem value="never">Never purge</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Danger Zone: Clean Slate Reset */}
      <div className="border border-destructive/30 rounded-2xl p-6 bg-destructive/5 flex flex-col gap-4 mt-4">
        <div className="flex items-center gap-2 text-destructive font-semibold">
          <AlertTriangle className="size-5" />
          <span>Danger Zone: Factory Reset</span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Need to start over? This action will permanently wipe out all your tasks, habits, occurrences, goals, AI memories, and activity telemetry, leaving you with a clean, blank slate.
        </p>
        <div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setResetConfirmOpen(true)}
          >
            Reset Project to Clean Slate
          </Button>
        </div>
      </div>

      {/* Confirmation Modal */}
      <Dialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" /> Confirm Clean Slate Reset
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            Are you absolutely sure? This will delete all tasks, habits, goals, and AI memory items across the entire project immediately. This action cannot be undone.
          </p>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setResetConfirmOpen(false)} disabled={resetting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleResetProject} disabled={resetting}>
              {resetting ? "Resetting..." : "Yes, Wipe Everything"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
