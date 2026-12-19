import type { Metadata } from "next";
import { Hind_Siliguri, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/components/providers/auth-context";
import { LanguageProvider } from "@/components/providers/language-context";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CivicLens — AI-Powered Smart City Intelligence Platform",
  description:
    "Bangladesh-focused civic intelligence platform for Dhaka. Prototype frontend UI with clearly labeled simulated data.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${hindSiliguri.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen font-sans bg-navy-950 text-slate-100 antialiased selection:bg-teal-500/30 selection:text-teal-200">
        <LanguageProvider>
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
