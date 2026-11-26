import Link from "next/link";
import { Clock3, Mail, MapPin, Navigation, Phone, MessageCircle } from "lucide-react";

export default function LocationContact() {
  return (
    <section
      id="contact"
      aria-labelledby="location-contact-heading"
      className="relative overflow-x-clip bg-[#090909] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="pointer-events-none absolute left-0 top-10 h-52 w-52 -translate-x-1/3 rounded-full bg-[#FF6B00]/10 blur-3xl sm:h-72 sm:w-72" />
      <div className="pointer-events-none absolute bottom-8 right-0 h-52 w-52 translate-x-1/3 rounded-full bg-[#FFC107]/10 blur-3xl sm:h-72 sm:w-72" />

      <div className="relative mx-auto w-full max-w-7xl">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p
            id="location-contact-heading"
            className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FFC107]"
          >
            VISIT US
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Find Your Nearest ChaapWale
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_42px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#FF6B00]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Address</p>
                  <p className="mt-1 text-base text-white/90">
                    T D College Road, 630, opposite Sai Mandir, Husainabad, Jaunpur, UP 222002
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#FF6B00]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Phone</p>
                  <a
                    href="tel:+919278309911"
                    className="mt-1 inline-block text-base text-white/90 transition duration-300 hover:text-white"
                  >
                    +91 92783 09911
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#FF6B00]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Email</p>
                  <a
                    href="mailto:chaapwale.comjaunpur@gmail.com"
                    className="mt-1 inline-block text-base text-white/90 transition duration-300 hover:text-white"
                  >
                    chaapwale.comjaunpur@gmail.com
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-[#FF6B00]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Opening Hours</p>
                  <p className="mt-1 text-base text-white/90">Monday - Sunday, 11:00 AM - 11:00 PM</p>
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
              <Link
                href="https://wa.me/919278309911?text=Hi%20ChaapWale%2C%20I%20want%20to%20place%20an%20order."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#25D366]/60 bg-[#25D366]/14 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-[#25D366]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] sm:w-auto"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                WhatsApp
              </Link>

              <Link
                href="https://maps.google.com/?q=T+D+College+Road+630+opposite+Sai+Mandir+Husainabad+Jaunpur+Uttar+Pradesh+222002"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#FF6B00]/60 bg-[#FF6B00]/14 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-[#FF6B00]/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] sm:w-auto"
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                Get Directions
              </Link>
            </div>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/5 p-3 shadow-[0_18px_42px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-4">
            <div className="relative flex h-full min-h-[380px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#171717] via-[#111111] to-[#0d0d0d]">
              <iframe
                title="ChaapWale Location on Google Maps"
                src="https://www.google.com/maps?q=T+D+College+Road+630+opposite+Sai+Mandir+Husainabad+Jaunpur+Uttar+Pradesh+222002&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="absolute inset-0 h-full w-full"
              />

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/55 to-transparent" />

              <Link
                href="https://maps.google.com/?q=T+D+College+Road+630+opposite+Sai+Mandir+Husainabad+Jaunpur+Uttar+Pradesh+222002"
                target="_blank"
                rel="noopener noreferrer"
                className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#090909]/75 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md transition duration-300 hover:bg-[#090909] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                Open in Maps
              </Link>
            </div>
          </article>
        </div>

        <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-6 text-center shadow-[0_16px_34px_rgba(0,0,0,0.3)] backdrop-blur-md">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FFC107]">Working Hours</p>
          <p className="mt-3 text-lg font-semibold text-white">Monday-Sunday</p>
          <p className="mt-1 text-base text-white/80">11:00 AM - 11:00 PM</p>
        </div>
      </div>
    </section>
  );
}
