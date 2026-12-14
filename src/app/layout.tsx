import type { Metadata } from "next";
import { Calistoga, Google_Sans, Roboto } from "next/font/google";
import "./globals.css";

const calistoga = Calistoga({
  variable: "--font-calistoga",
  subsets: ["latin", "latin-ext"],
  weight: "400",
  display: "swap",
});

const googleSans = Google_Sans({
  variable: "--font-google-sans",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700"],
  display: "swap",
});

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lumbre — Biblia para leer",
  description:
    "Explora y lee la Biblia Reina-Valera. Encuentra libros, capítulos y versículos en una biblioteca abierta.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${calistoga.variable} ${googleSans.variable} ${roboto.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
