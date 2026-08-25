import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "../styles/globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: {
    default: "KRONOS — Sistema de Horários",
    template: "%s · KRONOS",
  },
  description:
    "Geração, validação e ajuste de horários da ETEC Bento Quirino, com controle de disponibilidade docente e exportação em PDF.",
};

export const viewport: Viewport = {
  themeColor: "#08090a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-dvh bg-void font-sans text-mist antialiased">
        {children}
      </body>
    </html>
  );
}
