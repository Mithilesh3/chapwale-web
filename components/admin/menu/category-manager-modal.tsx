"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { Camera, Eye, EyeOff, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { type AdminCategory } from "../../../lib/admin/menu-items";
import { isUploadedImage } from "../../../lib/admin/image-upload";
import ConfirmDialog from "../ConfirmDialog";

type CategoryManagerModalProps = {
  open: boolean;
  categories: AdminCategory[];
  dishCounts: Record<string, number>;
  /** Image shown for a category: its uploaded image, otherwise the website's bundled photo. */
  imageFor: (category: Pick<AdminCategory, "name" | "image">) => string;
  onUpload: (file: File) => Promise<string>;
  onAdd: (name: string, image: string) => Promise<unknown>;
  onSetImage: (categoryId: string, image: string) => Promise<void>;
  onRename: (categoryId: string, name: string) => Promise<void>;
  onToggleHidden: (categoryId: string, isHidden: boolean) => Promise<void>;
  onDelete: (categoryId: string) => Promise<void>;
  onClose: () => void;
};

function Thumb({ src, alt, size = 44 }: { src: string; alt: string; size?: number }) {
  return (
    <span className="relative block shrink-0 overflow-hidden rounded-full border border-white/15 bg-[#0f0f0f]" style={{ width: size, height: size }}>
      {src ? <Image src={src} alt={alt} fill sizes={`${size}px`} className="object-cover" /> : null}
    </span>
  );
}

export default function CategoryManagerModal({
  open,
  categories,
  dishCounts,
  imageFor,
  onUpload,
  onAdd,
  onSetImage,
  onRename,
  onToggleHidden,
  onDelete,
  onClose,
}: CategoryManagerModalProps) {
  const titleId = useId();
  const [newName, setNewName] = useState("");
  const [newImage, setNewImage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminCategory | null>(null);
  const newFileRef = useRef<HTMLInputElement | null>(null);
  const rowFileRef = useRef<HTMLInputElement | null>(null);
  const [rowUploadTarget, setRowUploadTarget] = useState<AdminCategory | null>(null);

  if (!open) {
    return null;
  }

  const run = async (id: string, action: () => Promise<unknown>) => {
    try {
      setBusyId(id);
      setError(null);
      await action();
      return true;
    } catch (actionError) {
      setError(actionError instanceof Error && actionError.message ? actionError.message : "Something went wrong.");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl border border-white/10 bg-[#161616] shadow-[0_24px_60px_rgba(0,0,0,0.6)] sm:rounded-2xl"
      >
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-white">
            Categories
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white/70 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Add Category: name + image with preview */}
        <form
          className="space-y-3 border-b border-white/10 px-5 py-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (await run("new", () => onAdd(newName, newImage))) {
              setNewName("");
              setNewImage("");
            }
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/55">Add category</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => newFileRef.current?.click()}
              disabled={busyId === "new-image"}
              aria-label={newImage ? "Change category image" : "Upload category image"}
              className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              {newImage ? (
                <Thumb src={newImage} alt="New category preview" size={56} />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-white/25 text-white/55">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
            </button>
            <input
              ref={newFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) {
                  void run("new-image", async () => setNewImage(await onUpload(file)));
                }
              }}
            />
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Category name"
              aria-label="New category name"
              className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0f0f0f] px-3.5 text-base text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00] sm:text-sm"
            />
            <button
              type="submit"
              disabled={busyId === "new" || busyId === "new-image" || newName.trim().length < 2}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          </div>
          <p className="text-xs text-white/45">
            {busyId === "new-image"
              ? "Processing image…"
              : newImage
                ? "Image ready. "
                : "Tap the circle to add an image (optional). "}
            {newImage ? (
              <button type="button" onClick={() => setNewImage("")} className="font-semibold text-red-200 hover:text-red-100">
                Remove image
              </button>
            ) : null}
          </p>
        </form>

        {error ? (
          <p className="mx-5 mt-3 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-100" role="alert">
            {error}
          </p>
        ) : null}

        <input
          ref={rowFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            const target = rowUploadTarget;
            event.target.value = "";
            if (file && target) {
              void run(target.id, async () => onSetImage(target.id, await onUpload(file)));
            }
          }}
        />

        <ul className="divide-y divide-white/10 overflow-y-auto px-5 py-2">
          {categories.map((category) => {
            const count = dishCounts[category.id] ?? 0;
            const isEditing = editingId === category.id;
            const busy = busyId === category.id;
            const hasCustomImage = isUploadedImage(category.image);

            return (
              <li key={category.id} className="flex items-center gap-3 py-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setRowUploadTarget(category);
                    rowFileRef.current?.click();
                  }}
                  aria-label={`Change image for ${category.name}`}
                  title="Change image"
                  className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] disabled:opacity-50"
                >
                  <Thumb src={imageFor(category)} alt={category.name} />
                  <span className="absolute -bottom-0.5 -right-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#161616] bg-[#FF6B00] text-white">
                    <Camera className="h-3 w-3" aria-hidden="true" />
                  </span>
                </button>

                {isEditing ? (
                  <form
                    className="flex min-w-0 flex-1 gap-2"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      if (await run(category.id, () => onRename(category.id, editName))) {
                        setEditingId(null);
                      }
                    }}
                  >
                    <input
                      autoFocus
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      aria-label="Category name"
                      className="h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0f0f0f] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
                    />
                    <button type="submit" disabled={busy} className="h-10 rounded-lg bg-[#FF6B00] px-3 text-xs font-semibold text-white disabled:opacity-50">
                      Save
                    </button>
                    <button type="button" onClick={() => setEditingId(null)} className="h-10 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white">
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-semibold ${category.isHidden ? "text-white/45" : "text-white"}`}>{category.name}</p>
                      <p className="text-xs text-white/45">
                        {busy ? "Saving…" : `${count} dish${count === 1 ? "" : "es"}`}
                        {category.isHidden ? " · hidden from customers" : ""}
                        {hasCustomImage && !busy ? (
                          <>
                            {" · "}
                            <button
                              type="button"
                              onClick={() => void run(category.id, () => onSetImage(category.id, ""))}
                              className="font-semibold text-red-200 hover:text-red-100"
                            >
                              Remove image
                            </button>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Rename ${category.name}`}
                      onClick={() => {
                        setEditingId(category.id);
                        setEditName(category.name);
                      }}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white/75 hover:border-[#FF6B00]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={category.isHidden ? `Show ${category.name}` : `Hide ${category.name}`}
                      title={category.isHidden ? "Show on website" : "Hide from website"}
                      onClick={() => void run(category.id, () => onToggleHidden(category.id, !category.isHidden))}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white/75 hover:border-[#FF6B00] disabled:opacity-50"
                    >
                      {category.isHidden ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      disabled={busy || count > 0}
                      aria-label={`Delete ${category.name}`}
                      title={count > 0 ? "Move or delete its dishes first" : "Delete category"}
                      onClick={() => setPendingDelete(category)}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-400/30 text-red-200 hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <p className="border-t border-white/10 px-5 py-3 text-xs text-white/45">
          Tap a category&apos;s picture to change it. A category can only be deleted when it has no dishes.
        </p>
      </section>

      <ConfirmDialog
        key={pendingDelete?.id ?? "none"}
        open={pendingDelete !== null}
        tone="danger"
        title={`Delete "${pendingDelete?.name ?? ""}"?`}
        message="This category has no dishes. It will be removed from the menu."
        confirmLabel="Delete Category"
        busy={busyId === pendingDelete?.id}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) {
            return;
          }
          const target = pendingDelete;
          setPendingDelete(null);
          await run(target.id, () => onDelete(target.id));
        }}
      />
    </div>
  );
}
