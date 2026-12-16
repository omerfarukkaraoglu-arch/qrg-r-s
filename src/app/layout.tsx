import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Yurt QR Giriş Sistemi",
  description:
    "Öğrencilerin okuldan yurda giriş saatlerini QR kod ile hızlı ve güvenli şekilde kaydeden yoklama sistemi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={inter.variable}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
