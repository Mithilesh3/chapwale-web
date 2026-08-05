type NotificationBadgeProps = {
  count: number;
};

export default function NotificationBadge({ count }: NotificationBadgeProps) {
  if (count <= 0) {
    return null;
  }

  return (
    <span className="inline-flex min-w-5 items-center justify-center rounded-full border border-[#FF6B00]/50 bg-[#FF6B00]/18 px-1.5 text-[11px] font-semibold leading-5 text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}
