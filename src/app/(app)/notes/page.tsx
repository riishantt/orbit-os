import { getNotes } from "@/app/(app)/notes/actions";
import { NotesClient } from "@/components/notes/notes-client";

export const metadata = {
  title: "Notes | Orbit",
};

export default async function NotesPage() {
  const notes = await getNotes();

  return <NotesClient initialNotes={notes} />;
}
