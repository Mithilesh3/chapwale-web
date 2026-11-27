import Image from "next/image";
import Link from "next/link";
import { Camera, Clock3, Globe, Mail, MapPin, Phone, MessageCircle } from "lucide-react";

const quickLinks = [
  { label: "Home", href: "/#home" },
  { label: "Menu", href: "/menu#menu-categories" },
  { label: "Offers", href: "/menu#menu-categories" },
  { label: "Gallery", href: "/menu#menu-categories" },
  { label: "Contact", href: "/#contact" },
] as const;

const socialLinks = [
  {
    label: "Instagram",
    href: "https://instagram.com/chaapwale",
    Icon: Camera,
  },
  {
    label: "Facebook",
    href: "https://facebook.com/chaapwale",
    Icon: Globe,
  },
  {
    label: "WhatsApp",
    href: "https://wa.me/919278309911",
    Icon: MessageCircle,
  },
] as const;

export default function Footer() {
  return (
    <footer className="relative overflow-x-clip overflow-hidden border-t border-white/10 bg-[#090909] px-4 pb-0 pt-16 sm:px-6 lg:px-8" aria-label="Footer">
      <div className="pointer-events-none absolute -left-20 top-10 h-56 w-56 rounded-full bg-[#FF6B00]/12 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-8 h-56 w-56 rounded-full bg-[#FFC107]/10 blur-3xl" />

      <div className="relative mx-auto w-full max-w-7xl">
        <div className="grid grid-cols-1 gap-10 text-center sm:grid-cols-2 sm:text-left lg:grid-cols-4">
          <div className="flex flex-col items-center sm:items-start">
            <Link href="/" className="inline-flex items-center" aria-label="ChaapWale home">
              <Image
                src="/images/branding/chaapwale-logo-2026.jpg"
                alt="ChaapWale.com - Taste of Lucknow, Heart of Jaunpur"
                width={1200}
                height={400}
                loading="eager"
                quality={75}
                sizes="180px"
                className="h-auto w-[180px] rounded-md object-contain"
              />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
              Premium vegetarian chaap destination serving handcrafted flavours, live tandoor freshness, and unforgettable taste.
            </p>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-white">Quick Links</h3>
            <ul className="mt-4 space-y-2.5">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-white/75 transition duration-300 hover:text-[#FF6B00]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-white">Contact</h3>
            <ul className="mt-4 space-y-3">
              <li>
                <a
                  href="tel:+919278309911"
                  className="inline-flex items-start justify-center gap-2 text-sm text-white/75 transition duration-300 hover:text-[#FF6B00] sm:justify-start"
                >
                  <Phone className="mt-0.5 h-4 w-4" aria-hidden="true" />
                  +91 92783 09911
                </a>
              </li>
              <li>
                <a
                  href="mailto:chaapwale.comjaunpur@gmail.com"
                  className="inline-flex items-start justify-center gap-2 text-sm text-white/75 transition duration-300 hover:text-[#FF6B00] sm:justify-start"
                >
                  <Mail className="mt-0.5 h-4 w-4" aria-hidden="true" />
                  chaapwale.comjaunpur@gmail.com
                </a>
              </li>
              <li>
                <p className="inline-flex items-start justify-center gap-2 text-sm text-white/75 sm:justify-start">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  T D College Road, 630, opposite Sai Mandir, Husainabad, Jaunpur, UP 222002
                </p>
              </li>
              <li>
                <p className="inline-flex items-start justify-center gap-2 text-sm text-white/75 sm:justify-start">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  Mon-Sun: 11:00 AM - 11:00 PM
                </p>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-white">Follow Us</h3>
            <ul className="mt-4 space-y-2.5">
              {socialLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-white/75 transition duration-300 hover:text-[#FF6B00]"
                  >
                    <link.Icon className="h-4 w-4" aria-hidden="true" />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-white/10 py-5 text-center">
          <p className="text-xs tracking-wide text-white/60">© 2026 ChaapWale. All Rights Reserved.</p>
          <p className="mt-2 text-xs tracking-wide text-white/55">Privacy Policy | Terms of Service</p>
        </div>
      </div>
    </footer>
  );
}
