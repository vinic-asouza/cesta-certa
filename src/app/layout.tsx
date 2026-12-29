import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cesta Certa — Comparador de Preços de Supermercado",
  description:
    "Compare o total da sua lista de compras entre redes de supermercado com preços reais para o seu CEP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="min-h-screen bg-[#FAFAFA] font-sans text-zinc-900 antialiased selection:bg-emerald-100 selection:text-emerald-950">
        <div className="page-atmosphere" aria-hidden="true" />
        <div className="page-shell">{children}</div>
      </body>
    </html>
  );
}
