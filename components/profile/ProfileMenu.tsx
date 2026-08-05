import Link from "next/link";

const links = [
  { href: "/profile", label: "My Profile" },
  { href: "/my-orders", label: "My Orders" },
  { href: "/profile/addresses", label: "Saved Addresses" },
] as const;

export default function ProfileMenu() {
  return (
    <nav aria-label="Profile menu" className="rounded-2xl border border-white/10 bg-[#121212] p-2">
      <ul className="grid gap-2 sm:grid-cols-3">
        {links.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-medium text-white transition hover:border-[#FF6B00]/60 hover:bg-white/10"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
