import { formatAddressForDisplay } from "../../../lib/addresses";
import { type CustomerAddress } from "../../../types/address";

type AddressCardProps = {
  address: CustomerAddress;
  busy: boolean;
  deleting: boolean;
  onSetDefault: () => Promise<void>;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

function Badge({ children, tone = "neutral" }: { children: string; tone?: "neutral" | "accent" | "warning" }) {
  const style =
    tone === "accent"
      ? "border-[#FF6B00]/50 bg-[#FF6B00]/20 text-[#FFD8BF]"
      : tone === "warning"
        ? "border-emerald-300/40 bg-emerald-500/15 text-emerald-100"
        : "border-white/15 bg-white/5 text-white/80";

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${style}`}>{children}</span>;
}

export default function AddressCard({ address, busy, deleting, onSetDefault, onEdit, onDelete }: AddressCardProps) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#121212] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">{address.label}</Badge>
          {address.isDefault ? <Badge tone="warning">Default</Badge> : null}
        </div>
        <p className="text-xs text-white/50">{address.city}, {address.state}</p>
      </div>

      <h3 className="mt-3 text-base font-semibold text-white">{address.label} Address</h3>
      <p className="mt-1 text-sm text-white/75">{formatAddressForDisplay(address)}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {!address.isDefault ? (
          <button
            type="button"
            onClick={() => {
              void onSetDefault();
            }}
            disabled={busy || deleting}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
          >
            Set Default
          </button>
        ) : null}
        <button
          type="button"
          onClick={onEdit}
          disabled={busy || deleting}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => {
            void onDelete();
          }}
          disabled={busy || deleting}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-rose-300/40 px-3 text-xs font-semibold text-rose-100 transition hover:border-rose-200 disabled:opacity-60"
        >
          {deleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </article>
  );
}
