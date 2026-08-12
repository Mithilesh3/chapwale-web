import { useState } from "react";
import { getSafeErrorMessage } from "../../../lib/auth-errors";

type CustomerNotesProps = {
  initialNote: string;
  isSaving: boolean;
  onSave: (value: string) => Promise<void>;
};

export default function CustomerNotes({ initialNote, isSaving, onSave }: CustomerNotesProps) {
  const [note, setNote] = useState(() => initialNote);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const handleSave = async () => {
    try {
      setError(null);
      await onSave(note);
      setSavedAt(new Date());
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to save notes."));
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-white/50">Internal Notes</p>
        <h3 className="mt-1 text-lg font-semibold text-white">Notes</h3>
      </div>

      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={6}
        placeholder="Add private operational notes for support, fraud checks, and delivery preferences."
        className="mt-4 w-full rounded-xl border border-white/15 bg-[#101010] px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
      />

      {error ? (
        <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-white/50">{savedAt ? `Last saved ${savedAt.toLocaleTimeString("en-IN")}` : "Not saved yet"}</p>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Save Notes"}
        </button>
      </div>
    </section>
  );
}
