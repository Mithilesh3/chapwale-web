import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CustomerAuthProvider } from "../providers/customer-auth-provider";
import FloatingWhatsappButton from "../components/layout/floating-whatsapp-button";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://chaapwale.in"),
  title: {
    default: "ChaapWale | Premium Veg Grill House in Lucknow",
    template: "%s | ChaapWale",
  },
  applicationName: "ChaapWale",
  category: "food",
  description:
    "Experience premium vegetarian chaap, rolls, platters, and beverages at ChaapWale. Fresh live tandoor flavors, fast service, and authentic taste.",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "ChaapWale | Premium Veg Grill House in Lucknow",
    description:
      "Explore handcrafted chaap specials, premium grilled platters, and refreshing beverages at ChaapWale.",
    url: "https://chaapwale.in",
    siteName: "ChaapWale",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/images/branding/image.png",
        width: 1200,
        height: 630,
        alt: "ChaapWale branding",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ChaapWale | Premium Veg Grill House in Lucknow",
    description:
      "Fresh live tandoor chaap, handcrafted recipes, and premium vegetarian dining.",
    images: ["/images/branding/image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <CustomerAuthProvider>
          {children}
          <FloatingWhatsappButton />
        </CustomerAuthProvider>
      </body>
    </html>
  );
}
