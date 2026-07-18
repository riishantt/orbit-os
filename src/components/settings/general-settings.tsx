"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, SettingsIcon, Home, Trash2, ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { resetWholeProjectToCleanSlate } from "@/app/(app)/settings/actions";

interface GeneralSettingsProps {
  onNavigateToSecurity?: () => void;
}

export function GeneralSettings({ onNavigateToSecurity }: GeneralSettingsProps) {
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleResetProject = async () => {
    setResetting(true);
    try {
      await resetWholeProjectToCleanSlate();
      toast.success("Orbit was reset to a clean slate.");
      setResetConfirmOpen(false);
      window.location.href = "/";
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to reset Orbit.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <SettingsIcon className="size-5 text-primary" />
          <span>General Settings</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Core application preferences and default behaviors.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Application Name</CardTitle>
            <CardDescription className="text-xs">
              The display label shown across the interface and PWA title.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Input value="Orbit" readOnly className="max-w-xs font-medium bg-muted/40 cursor-not-allowed" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Home className="size-4 text-primary" />
              <span>Default Landing Page</span>
            </CardTitle>
            <CardDescription className="text-xs">
              The initial view opened when launching Orbit or starting a new session.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between border rounded-none p-3 bg-muted/20">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">Daily Flow</span>
                <span className="text-xs text-muted-foreground">Fixed default home route per system spec</span>
              </div>
              <span className="text-xs font-mono bg-muted px-2 py-1 rounded text-muted-foreground">Read-only</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Trash2 className="size-4 text-destructive" />
              <span>Trash Auto-Cleanup Retention</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Configure how long soft-deleted items remain in the Trash before automatic purging.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-muted-foreground">
              Retention policy and auto-purge interval are managed under <span className="font-medium text-foreground">Security & PIN</span>.
            </div>
            {onNavigateToSecurity && (
              <Button variant="outline" size="sm" onClick={onNavigateToSecurity} className="shrink-0 flex items-center gap-1.5">
                <span>Manage in Security</span>
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-destructive/30 bg-destructive/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-4" />
              <span>Clean Slate Reset</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Permanently remove your tasks, habits, categories, notes, briefings, memories, trash, subscriptions, and activity history while keeping settings and API keys.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setResetConfirmOpen(true)}
            >
              Reset Orbit Data
            </Button>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <AlertTriangle />
            </AlertDialogMedia>
            <AlertDialogTitle>Reset Orbit data?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes all working data inside Orbit and cannot be undone. API keys, PIN settings, and app settings are preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resetting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={resetting}
              onClick={(event) => {
                event.preventDefault();
                void handleResetProject();
              }}
            >
              {resetting ? "Resetting..." : "Reset Data"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
