import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { library, normalizeSearchText } from "@/lib/bible";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SearchEntry = {
  book: string;
  slug: string;
  chapter: number;
  verse: number;
  text: string;
  normalized: string;
};

let indexPromise: Promise<SearchEntry[]> | undefined;

function getIndex() {
  if (!indexPromise) {
    indexPromise = Promise.all(
      library.books.map(async (book) => {
        const file = path.join(process.cwd(), "data", "bible", `${book.slug}.json`);
        const content = JSON.parse(await readFile(file, "utf8")) as {
          chapters: { number: number; verses: { n: number; text: string }[] }[];
        };

        return content.chapters.flatMap((chapter) =>
          chapter.verses.map((verse) => ({
            book: book.name,
            slug: book.slug,
            chapter: chapter.number,
            verse: verse.n,
            text: verse.text,
            normalized: normalizeSearchText(verse.text),
          })),
        );
      }),
    ).then((books) => books.flat());
  }

  return indexPromise;
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const query = searchParams.get("q")?.trim() ?? "";
  const normalizedQuery = normalizeSearchText(query);
  const offset = Number(searchParams.get("offset") ?? 0);

  if (normalizedQuery.length < 2) {
    return NextResponse.json({ results: [], total: 0 });
  }

  if (
    normalizedQuery.length > 100 ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 100000
  ) {
    return NextResponse.json(
      { error: "La búsqueda o el desplazamiento no son válidos." },
      { status: 400 },
    );
  }

  try {
    const index = await getIndex();
    const matches = index.filter((entry) => entry.normalized.includes(normalizedQuery));
    const results = matches
      .slice(offset, offset + 40)
      .map(({ normalized: _normalized, ...entry }) => entry);

    return NextResponse.json(
      { results, total: matches.length, hasMore: offset + results.length < matches.length },
      { headers: { "Cache-Control": "private, max-age=30" } },
    );
  } catch (error) {
    indexPromise = undefined;
    console.error("Could not search the Bible corpus:", error);
    return NextResponse.json(
      { error: "No se pudo buscar en el texto. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
