import type { Metadata } from "next";
import { Google_Sans, Roboto } from "next/font/google";
import "./globals.css";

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
    <html lang="es" className={`${googleSans.variable} ${roboto.variable}`}>
      <body>{children}</body>
    </html>
  );
}
