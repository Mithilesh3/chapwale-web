import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Delivery",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#090909",
};

/** Delivery Boy Portal: its own minimal shell — no customer navbar, no admin menus. */
export default function DeliveryLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <main className="min-h-screen bg-[#090909] px-4 py-5 text-white sm:py-8">{children}</main>;
}
