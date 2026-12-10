// Generates a clean, app-ready Bible dataset from the Reina-Valera JSON source.
// Source: https://github.com/aruljohn/Reina-Valera (MIT)

import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SOURCE_DIR = path.join(ROOT, "Reina-Valera-main");
const OUT_BIBLE_DIR = path.join(ROOT, "data", "bible");
const OUT_META = path.join(ROOT, "src", "data", "library.json");

/**
 * Display metadata in canonical order. `source` matches the book name in Books.json.
 * Names are normalised to the common Spanish forms while the verse text stays untouched.
 */
const CANON = [
  { source: "Génesis", name: "Génesis", slug: "genesis", short: "Gn", genre: "Pentateuco", aliases: ["Gen", "Genesis"] },
  { source: "Éxodo", name: "Éxodo", slug: "exodo", short: "Éx", genre: "Pentateuco", aliases: ["Ex", "Exodo"] },
  { source: "Levítico", name: "Levítico", slug: "levitico", short: "Lv", genre: "Pentateuco", aliases: ["Lev", "Levitico"] },
  { source: "Números", name: "Números", slug: "numeros", short: "Nm", genre: "Pentateuco", aliases: ["Num", "Numeros"] },
  { source: "Deuteronomio", name: "Deuteronomio", slug: "deuteronomio", short: "Dt", genre: "Pentateuco", aliases: ["Deut"] },
  { source: "Josué", name: "Josué", slug: "josue", short: "Jos", genre: "Históricos", aliases: ["Josue"] },
  { source: "Jueces", name: "Jueces", slug: "jueces", short: "Jue", genre: "Históricos", aliases: ["Jc"] },
  { source: "Rut", name: "Rut", slug: "rut", short: "Rt", genre: "Históricos", aliases: ["Ruth"] },
  { source: "1 Samuel", name: "1 Samuel", slug: "1-samuel", short: "1 S", genre: "Históricos", aliases: ["1 Sam", "Primera de Samuel", "I Samuel"] },
  { source: "2 Samuel", name: "2 Samuel", slug: "2-samuel", short: "2 S", genre: "Históricos", aliases: ["2 Sam", "Segunda de Samuel", "II Samuel"] },
  { source: "1 Reyes", name: "1 Reyes", slug: "1-reyes", short: "1 R", genre: "Históricos", aliases: ["1 Re", "Primera de Reyes", "I Reyes"] },
  { source: "2 Reyes", name: "2 Reyes", slug: "2-reyes", short: "2 R", genre: "Históricos", aliases: ["2 Re", "Segunda de Reyes", "II Reyes"] },
  { source: "1 Crónicas", name: "1 Crónicas", slug: "1-cronicas", short: "1 Cr", genre: "Históricos", aliases: ["1 Cron", "1 Cronicas", "Primera de Crónicas"] },
  { source: "2 Crónicas", name: "2 Crónicas", slug: "2-cronicas", short: "2 Cr", genre: "Históricos", aliases: ["2 Cron", "2 Cronicas", "Segunda de Crónicas"] },
  { source: "Ésdras", name: "Esdras", slug: "esdras", short: "Esd", genre: "Históricos", aliases: ["Ésdras", "Esd", "Ezra"] },
  { source: "Nehemías", name: "Nehemías", slug: "nehemias", short: "Neh", genre: "Históricos", aliases: ["Nehemias", "Neh"] },
  { source: "Ester", name: "Ester", slug: "ester", short: "Est", genre: "Históricos", aliases: ["Esther"] },
  { source: "Job", name: "Job", slug: "job", short: "Job", genre: "Poesía y sabiduría", aliases: [] },
  { source: "Salmos", name: "Salmos", slug: "salmos", short: "Sal", genre: "Poesía y sabiduría", aliases: ["Salmo", "Ps", "Psalm"] },
  { source: "Proverbios", name: "Proverbios", slug: "proverbios", short: "Pr", genre: "Poesía y sabiduría", aliases: ["Prov", "Proverbio"] },
  { source: "Eclesiástes", name: "Eclesiastés", slug: "eclesiastes", short: "Ec", genre: "Poesía y sabiduría", aliases: ["Ecles", "Qohelet"] },
  { source: "Cantares", name: "Cantares", slug: "cantares", short: "Cnt", genre: "Poesía y sabiduría", aliases: ["Cantar de los Cantares", "Cantico", "Cánticos"] },
  { source: "Isaías", name: "Isaías", slug: "isaias", short: "Is", genre: "Profetas mayores", aliases: ["Isaias", "Isa"] },
  { source: "Jeremías", name: "Jeremías", slug: "jeremias", short: "Jer", genre: "Profetas mayores", aliases: ["Jeremias"] },
  { source: "Lamentaciones", name: "Lamentaciones", slug: "lamentaciones", short: "Lm", genre: "Profetas mayores", aliases: ["Lam"] },
  { source: "Ezequiel", name: "Ezequiel", slug: "ezequiel", short: "Ez", genre: "Profetas mayores", aliases: ["Ezeq"] },
  { source: "Daniel", name: "Daniel", slug: "daniel", short: "Dn", genre: "Profetas mayores", aliases: ["Dan"] },
  { source: "Oséas", name: "Oseas", slug: "oseas", short: "Os", genre: "Profetas menores", aliases: ["Oséas", "Hosea"] },
  { source: "Joel", name: "Joel", slug: "joel", short: "Jl", genre: "Profetas menores", aliases: [] },
  { source: "Amós", name: "Amós", slug: "amos", short: "Am", genre: "Profetas menores", aliases: ["Amos"] },
  { source: "Abdías", name: "Abdías", slug: "abdias", short: "Abd", genre: "Profetas menores", aliases: ["Abdias", "Obadías"] },
  { source: "Jonás", name: "Jonás", slug: "jonas", short: "Jon", genre: "Profetas menores", aliases: ["Jonas"] },
  { source: "Miquéas", name: "Miqueas", slug: "miqueas", short: "Mi", genre: "Profetas menores", aliases: ["Miquéas", "Mich"] },
  { source: "Nahum", name: "Nahúm", slug: "nahum", short: "Nah", genre: "Profetas menores", aliases: ["Nahum"] },
  { source: "Habacuc", name: "Habacuc", slug: "habacuc", short: "Hab", genre: "Profetas menores", aliases: ["Habakkuk"] },
  { source: "Sofonías", name: "Sofonías", slug: "sofonias", short: "Sof", genre: "Profetas menores", aliases: ["Sofonias", "Zeph"] },
  { source: "Aggeo", name: "Hageo", slug: "hageo", short: "Hag", genre: "Profetas menores", aliases: ["Aggeo", "Ageo"] },
  { source: "Zacarías", name: "Zacarías", slug: "zacarias", short: "Zac", genre: "Profetas menores", aliases: ["Zacarias", "Zech"] },
  { source: "Malaquías", name: "Malaquías", slug: "malaquias", short: "Mal", genre: "Profetas menores", aliases: ["Malaquias"] },
  { source: "San Mateo", name: "Mateo", slug: "mateo", short: "Mt", genre: "Evangelios", aliases: ["San Mateo", "Mat", "Matthew"] },
  { source: "San Márcos", name: "Marcos", slug: "marcos", short: "Mr", genre: "Evangelios", aliases: ["San Márcos", "San Marcos", "Marc", "Mark"] },
  { source: "San Lúcas", name: "Lucas", slug: "lucas", short: "Lc", genre: "Evangelios", aliases: ["San Lúcas", "San Lucas", "Luc", "Luke"] },
  { source: "San Juan", name: "Juan", slug: "juan", short: "Jn", genre: "Evangelios", aliases: ["San Juan", "John"] },
  { source: "Los Actos", name: "Hechos", slug: "hechos", short: "Hch", genre: "Historia de la iglesia", aliases: ["Los Actos", "Actos", "Hechos de los Apóstoles", "Hec", "Acts"] },
  { source: "Romanos", name: "Romanos", slug: "romanos", short: "Ro", genre: "Cartas de Pablo", aliases: ["Rom", "Romanos"] },
  { source: "1 Corintios", name: "1 Corintios", slug: "1-corintios", short: "1 Co", genre: "Cartas de Pablo", aliases: ["1 Cor", "Primera de Corintios", "I Corintios"] },
  { source: "2 Corintios", name: "2 Corintios", slug: "2-corintios", short: "2 Co", genre: "Cartas de Pablo", aliases: ["2 Cor", "Segunda de Corintios", "II Corintios"] },
  { source: "Gálatas", name: "Gálatas", slug: "galatas", short: "Gá", genre: "Cartas de Pablo", aliases: ["Galatas", "Gál"] },
  { source: "Efesios", name: "Efesios", slug: "efesios", short: "Ef", genre: "Cartas de Pablo", aliases: ["Efe"] },
  { source: "Filipenses", name: "Filipenses", slug: "filipenses", short: "Fil", genre: "Cartas de Pablo", aliases: ["Flp"] },
  { source: "Colosenses", name: "Colosenses", slug: "colosenses", short: "Col", genre: "Cartas de Pablo", aliases: ["Col"] },
  { source: "1 Tesalonicenses", name: "1 Tesalonicenses", slug: "1-tesalonicenses", short: "1 Ts", genre: "Cartas de Pablo", aliases: ["1 Tes", "1 Tesalonicenses", "Primera de Tesalonicenses"] },
  { source: "2 Tesalonicenses", name: "2 Tesalonicenses", slug: "2-tesalonicenses", short: "2 Ts", genre: "Cartas de Pablo", aliases: ["2 Tes", "2 Tesalonicenses", "Segunda de Tesalonicenses"] },
  { source: "1 Timoteo", name: "1 Timoteo", slug: "1-timoteo", short: "1 Ti", genre: "Cartas de Pablo", aliases: ["1 Tim", "Primera de Timoteo"] },
  { source: "2 Timoteo", name: "2 Timoteo", slug: "2-timoteo", short: "2 Ti", genre: "Cartas de Pablo", aliases: ["2 Tim", "Segunda de Timoteo"] },
  { source: "Tito", name: "Tito", slug: "tito", short: "Tit", genre: "Cartas de Pablo", aliases: [] },
  { source: "Filemón", name: "Filemón", slug: "filemon", short: "Flm", genre: "Cartas de Pablo", aliases: ["Filemon", "Filem"] },
  { source: "Hebreos", name: "Hebreos", slug: "hebreos", short: "Heb", genre: "Cartas generales", aliases: ["Heb"] },
  { source: "Santiago", name: "Santiago", slug: "santiago", short: "Stg", genre: "Cartas generales", aliases: ["Sant", "James"] },
  { source: "1 San Pedro", name: "1 Pedro", slug: "1-pedro", short: "1 P", genre: "Cartas generales", aliases: ["1 San Pedro", "1 Pedro", "1 Pe", "Primera de Pedro"] },
  { source: "2 San Pedro", name: "2 Pedro", slug: "2-pedro", short: "2 P", genre: "Cartas generales", aliases: ["2 San Pedro", "2 Pedro", "2 Pe", "Segunda de Pedro"] },
  { source: "1 San Juan", name: "1 Juan", slug: "1-juan", short: "1 Jn", genre: "Cartas generales", aliases: ["1 San Juan", "1 Juan", "Primera de Juan"] },
  { source: "2 San Juan", name: "2 Juan", slug: "2-juan", short: "2 Jn", genre: "Cartas generales", aliases: ["2 San Juan", "2 Juan", "Segunda de Juan"] },
  { source: "3 San Juan", name: "3 Juan", slug: "3-juan", short: "3 Jn", genre: "Cartas generales", aliases: ["3 San Juan", "3 Juan", "Tercera de Juan"] },
  { source: "San Júdas", name: "Judas", slug: "judas", short: "Jud", genre: "Cartas generales", aliases: ["San Júdas", "San Judas", "Júdas", "Jude"] },
  { source: "Revelación", name: "Apocalipsis", slug: "apocalipsis", short: "Ap", genre: "Profecía", aliases: ["Revelación", "Revelacion", "Apoc", "Rev", "Revelation"] },
];

const cleanText = (text) =>
  text
    .replace(/¶/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();

const run = async () => {
  const listed = JSON.parse(await readFile(path.join(SOURCE_DIR, "Books.json"), "utf8"));

  if (listed.length !== CANON.length) {
    throw new Error(`Expected ${CANON.length} books, Books.json lists ${listed.length}.`);
  }

  CANON.forEach((book, index) => {
    if (listed[index] !== book.source) {
      throw new Error(`Book order mismatch at ${index + 1}: expected "${book.source}", got "${listed[index]}".`);
    }
  });

  await rm(OUT_BIBLE_DIR, { recursive: true, force: true });
  await mkdir(OUT_BIBLE_DIR, { recursive: true });
  await mkdir(path.dirname(OUT_META), { recursive: true });

  let totalChapters = 0;
  let totalVerses = 0;

  const books = [];

  for (const meta of CANON) {
    const raw = JSON.parse(await readFile(path.join(SOURCE_DIR, `${meta.source}.json`), "utf8"));
    const chapters = raw.chapters.map((chapter) => ({
      number: Number(chapter.chapter),
      verses: chapter.verses.map((verse) => ({
        n: Number(verse.verse),
        text: cleanText(String(verse.text)),
      })),
    }));

    const verseCount = chapters.reduce((sum, chapter) => sum + chapter.verses.length, 0);
    const order = books.length + 1;

    await writeFile(
      path.join(OUT_BIBLE_DIR, `${meta.slug}.json`),
      JSON.stringify({ slug: meta.slug, name: meta.name, chapters }),
    );

    books.push({
      slug: meta.slug,
      name: meta.name,
      short: meta.short,
      sourceName: meta.source,
      testament: order <= 39 ? "AT" : "NT",
      order,
      genre: meta.genre,
      chapterCount: chapters.length,
      verseCount,
      chapters: chapters.map((chapter) => chapter.verses.length),
      aliases: [...new Set([meta.source, meta.name, meta.short, ...meta.aliases])],
    });

    totalChapters += chapters.length;
    totalVerses += verseCount;
  }

  const library = {
    version: 1,
    source: "Reina-Valera",
    generatedAt: new Date().toISOString(),
    totals: {
      books: books.length,
      chapters: totalChapters,
      verses: totalVerses,
      oldTestament: books.filter((book) => book.testament === "AT").length,
      newTestament: books.filter((book) => book.testament === "NT").length,
    },
    books,
  };

  await writeFile(OUT_META, JSON.stringify(library, null, 2));

  console.log(
    `Biblioteca generada: ${library.totals.books} libros, ${totalChapters} capítulos, ${totalVerses} versículos.`,
  );
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
