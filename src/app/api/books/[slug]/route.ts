import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { library } from "@/lib/bible";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": "no-store",
    },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const book = library.books.find((item) => item.slug === slug);
  const chapterNumber = Number(new URL(request.url).searchParams.get("chapter"));

  if (!book) {
    return jsonNoStore({ error: "No encontramos ese libro." }, 404);
  }

  if (
    !Number.isInteger(chapterNumber) ||
    chapterNumber < 1 ||
    chapterNumber > book.chapterCount
  ) {
    return jsonNoStore({ error: "El capítulo solicitado no existe." }, 400);
  }

  try {
    const file = path.join(process.cwd(), "data", "bible", `${book.slug}.json`);
    const content = JSON.parse(await readFile(file, "utf8")) as {
      slug: string;
      name: string;
      chapters: { number: number; verses: { n: number; text: string }[] }[];
    };
    const chapter = content.chapters.find((item) => item.number === chapterNumber);

    if (!chapter) {
      return jsonNoStore(
        { error: "No encontramos ese capítulo en la fuente de lectura." },
        404,
      );
    }

    return jsonNoStore({ book: { slug: content.slug, name: content.name }, chapter });
  } catch (error) {
    console.error("Could not read Bible chapter:", error);
    return jsonNoStore({ error: "No se pudo cargar el texto. Inténtalo de nuevo." }, 500);
  }
}
