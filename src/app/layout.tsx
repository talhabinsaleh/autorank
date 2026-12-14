import type { Metadata } from "next";
import { Caveat, Fraunces, IBM_Plex_Mono, Public_Sans } from "next/font/google";
import "./globals.css";

const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"], axes: ["SOFT", "opsz"] });
const body = Public_Sans({ variable: "--font-body", subsets: ["latin"] });
const script = Caveat({ variable: "--font-script", subsets: ["latin"], weight: ["500", "700"] });
const code = IBM_Plex_Mono({ variable: "--font-code", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://autorank-537.pages.dev"),
  title: { default: "AutoRank: SEO articles planned from your Search Console data", template: "%s · AutoRank" },
  description: "AutoRank finds the keywords you almost rank for, plans a content calendar, writes drafts with your own AI key and publishes to WordPress after you approve. By Talha Labs.",
  openGraph: { images: ["/og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${body.variable} ${script.variable} ${code.variable} antialiased`}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
