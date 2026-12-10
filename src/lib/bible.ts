import library from "@/data/library.json";

export type BibleBook = (typeof library.books)[number];
export type BibleChapter = {
  number: number;
  verses: { n: number; text: string }[];
};

export { library };

export function normalizeSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();
}
