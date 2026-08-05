type SaveBarProps = {
  saveState: "idle" | "unsaved" | "saving" | "saved";
  hasUnsavedChanges: boolean;
  onSave: () => Promise<void>;
  onReset: () => void;
};

function getStatusLabel(saveState: SaveBarProps["saveState"], hasUnsavedChanges: boolean): string {
  if (saveState === "saving") {
    return "Saving...";
  }

  if (hasUnsavedChanges || saveState === "unsaved") {
    return "Unsaved Changes";
  }

  if (saveState === "saved") {
    return "Saved Successfully";
  }

  return "All Changes Saved";
}

export default function SaveBar({
  saveState,
  hasUnsavedChanges,
  onSave,
  onReset,
}: SaveBarProps) {
  const statusLabel = getStatusLabel(saveState, hasUnsavedChanges);

  return (
    <div className="sticky bottom-0 z-20 mt-6 rounded-2xl border border-white/10 bg-[#101010]/95 p-4 backdrop-blur">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-white/85">{statusLabel}</p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onReset}
            disabled={saveState === "saving" || !hasUnsavedChanges}
            className="rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:border-white/35 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => void onSave()}
            disabled={saveState === "saving" || !hasUnsavedChanges}
            className="rounded-lg bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 py-2 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saveState === "saving" ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
