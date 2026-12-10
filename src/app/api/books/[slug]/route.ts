import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { library } from "@/lib/bible";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const book = library.books.find((item) => item.slug === slug);
  const chapterNumber = Number(new URL(request.url).searchParams.get("chapter"));

  if (!book) {
    return NextResponse.json({ error: "No encontramos ese libro." }, { status: 404 });
  }

  if (
    !Number.isInteger(chapterNumber) ||
    chapterNumber < 1 ||
    chapterNumber > book.chapterCount
  ) {
    return NextResponse.json(
      { error: "El capítulo solicitado no existe." },
      { status: 400 },
    );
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
      return NextResponse.json(
        { error: "No encontramos ese capítulo en la fuente de lectura." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { book: { slug: content.slug, name: content.name }, chapter },
      { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    console.error("Could not read Bible chapter:", error);
    return NextResponse.json(
      { error: "No se pudo cargar el texto. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
