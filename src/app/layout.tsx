import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
