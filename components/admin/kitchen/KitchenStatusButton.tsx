import { type KitchenOrderStatus } from "../../../lib/admin/kitchen";

type KitchenStatusButtonProps = {
  status: KitchenOrderStatus;
  disabled: boolean;
  onClick: () => Promise<void>;
};

function buttonConfig(status: KitchenOrderStatus): { label: string; className: string } | null {
  if (status === "Accepted") {
    return {
      label: "Start Preparing",
      className:
        "border-orange-400/50 bg-orange-500/20 text-orange-100 hover:bg-orange-500/30",
    };
  }

  if (status === "Preparing") {
    return {
      label: "Mark Ready",
      className:
        "border-blue-400/50 bg-blue-500/20 text-blue-100 hover:bg-blue-500/30",
    };
  }

  return null;
}

export default function KitchenStatusButton({
  status,
  disabled,
  onClick,
}: KitchenStatusButtonProps) {
  const config = buttonConfig(status);

  if (!config) {
    return null;
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        void onClick();
      }}
      className={`inline-flex h-10 w-full items-center justify-center rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${config.className}`}
    >
      {disabled ? "Updating..." : config.label}
    </button>
  );
}
