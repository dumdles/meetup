import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { accountsConfig } from "@/lib/auth-config";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

const description = "Find a time that works for everyone. No accounts, just your name.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Meetup", template: "%s · Meetup" },
  description,
  applicationName: "Meetup",
  openGraph: { siteName: "Meetup", type: "website", title: "Meetup", description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2fb" },
    { media: "(prefers-color-scheme: dark)", color: "#100e1e" },
  ],
};

// Applies the saved light/dark choice before the page paints, so there's no flash.
const themeScript = `try{var t=localStorage.getItem("meetup:theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers accounts={accountsConfig()}>{children}</Providers>
      </body>
    </html>
  );
}
