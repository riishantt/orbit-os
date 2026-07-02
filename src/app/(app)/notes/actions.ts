"use server";

export async function saveUncategorizedToNotes(
  rawText: string
): Promise<{ success: boolean; noteId?: string }> {
  // Minimal stub for cross-branch coordination.
  // The real Notes feature and storage logic are being built by a parallel agent.
  return { success: true, noteId: "stub-note-id" };
}
