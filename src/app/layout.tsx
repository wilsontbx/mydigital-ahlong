import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Providers from "@/components/Providers";
import { PALETTE_BOOT_SCRIPT } from "@/lib/utils/palette";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Ah Long — split bills with friends",
    template: "%s · Ah Long",
  },
  description: "Track shared expenses for trips, housemates and couples, and see who owes whom at a glance.",
};

export const viewport: Viewport = {
  // Edge to edge on iPhones; the safe-area insets (notch, home bar) are padded where needed
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef6f2" },
    { media: "(prefers-color-scheme: dark)", color: "#08110e" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        {/* Apply the saved colour theme before first paint (no flash of the default) */}
        <script dangerouslySetInnerHTML={{ __html: PALETTE_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-canvas text-fg font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
