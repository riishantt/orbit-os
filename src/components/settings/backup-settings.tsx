"use client";

import { useState } from "react";
import { Download, Upload, AlertTriangle, FileJson } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { generateExportData } from "@/app/(app)/settings/export-actions";
import { toDateString } from "@/lib/time-blocks";
export function BackupSettings() {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const data = await generateExportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `orbit-backup-${toDateString()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("Backup downloaded successfully");
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate backup");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 max-w-2xl">
      <div>
        <h3 className="text-xl font-bold tracking-tight mb-1">Backup & Export</h3>
        <p className="text-sm text-muted-foreground">
          Download a complete copy of your Orbit data or import a previous backup.
        </p>
      </div>

      <div className="border rounded-none p-5 md:p-6 flex flex-col gap-4 bg-card shadow-sm">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-primary/10 text-primary rounded-none shrink-0">
            <Download className="size-6" />
          </div>
          <div className="flex-1 flex flex-col gap-1.5">
            <h4 className="font-semibold text-base">Export Data</h4>
            <p className="text-sm text-muted-foreground">
              Download all your categories, tasks, habits, and AI memory as a JSON file. Keep this safe!
            </p>
            <div className="pt-2">
              <Button onClick={handleExport} disabled={isExporting} className="gap-2">
                <FileJson className="size-4" />
                {isExporting ? "Generating..." : "Download JSON Backup"}
              </Button>
            </div>
          </div>
        </div>
      </div>
      
      <div className="border rounded-none p-5 md:p-6 flex flex-col gap-4 bg-card shadow-sm opacity-50">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-muted text-muted-foreground rounded-none shrink-0">
            <Upload className="size-6" />
          </div>
          <div className="flex-1 flex flex-col gap-1.5">
            <h4 className="font-semibold text-base">Import Data</h4>
            <p className="text-sm text-muted-foreground">
              Restore your Orbit system from a previously exported JSON backup file.
            </p>
            <div className="pt-2">
              <Button disabled variant="outline" className="gap-2">
                <Upload className="size-4" />
                Import (Coming Soon)
              </Button>
            </div>
            <div className="flex items-center gap-2 mt-2 text-xs text-amber-600 bg-amber-500/10 p-2 rounded-none">
              <AlertTriangle className="size-4 shrink-0" />
              <span>Importing data will overwrite existing data. Make sure to back up first. (Feature in development)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
