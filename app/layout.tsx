import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { cairo } from "./fonts";
import "./globals.css";
import { Toaster } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "أكاديمية الصفوة القرآنية | لوحة التحكم",
  description: "منصة إدارة أكاديمية الصفوة القرآنية",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#0b4f8a",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`bg-background ${cairo.variable}`}>
      <body className="antialiased">
        {children}
        <Toaster />
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
