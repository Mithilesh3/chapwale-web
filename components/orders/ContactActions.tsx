import { MessageCircle, Phone } from "lucide-react";

const DEFAULT_RESTAURANT_NUMBER = "919278309911";

function toDialDigits(value: string | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");

  if (digits.length === 10) {
    return `91${digits}`;
  }

  return digits || DEFAULT_RESTAURANT_NUMBER;
}

type ContactActionsProps = {
  supportPhone?: string;
  whatsappNumber?: string;
  orderNumber?: string;
  className?: string;
};

export const contactButtonClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00]/60 hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]";

/** Call and WhatsApp the restaurant. Falls back to the restaurant number when settings are empty. */
export default function ContactActions({ supportPhone, whatsappNumber, orderNumber, className = "" }: ContactActionsProps) {
  const phoneDigits = toDialDigits(supportPhone);
  const whatsappDigits = toDialDigits(whatsappNumber || supportPhone);
  const message = encodeURIComponent(
    orderNumber ? `Hi ChaapWale, I have a question about my order ${orderNumber}.` : "Hi ChaapWale, I have a question about my order."
  );

  return (
    <div className={`grid grid-cols-2 gap-2 ${className}`}>
      <a href={`tel:+${phoneDigits}`} className={contactButtonClass}>
        <Phone className="h-4 w-4" aria-hidden="true" />
        Call
      </a>
      <a
        href={`https://wa.me/${whatsappDigits}?text=${message}`}
        target="_blank"
        rel="noopener noreferrer"
        className={contactButtonClass}
      >
        <MessageCircle className="h-4 w-4 text-[#25D366]" aria-hidden="true" />
        WhatsApp
      </a>
    </div>
  );
}
