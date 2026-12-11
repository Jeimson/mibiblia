"use client";

import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Feather,
  House,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type BibleBook, type BibleChapter, library } from "@/lib/bible";

type SearchResult = {
  book: string;
  slug: string;
  chapter: number;
  verse: number;
  text: string;
};

type ChapterResponse = {
  book: { slug: string; name: string };
  chapter: BibleChapter;
};

type RecentChapter = {
  slug: string;
  chapter: number;
};

const books = library.books as BibleBook[];
const RECENT_CHAPTERS_KEY = "lumbre:recent-chapters";
const RECENT_CHAPTERS_LIMIT = 15;
const testaments = [
  { key: "AT", label: "Antiguo Testamento" },
  { key: "NT", label: "Nuevo Testamento" },
] as const;

function SkeletonVerses() {
  return (
    <div className="verse-skeletons" aria-label="Cargando versículos" aria-busy="true">
      {Array.from({ length: 7 }, (_, index) => (
        <div className="verse-skeleton-row" key={index}>
          <span className="skeleton skeleton-number" />
          <span className={`skeleton skeleton-text width-${index % 3}`} />
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const [bookSlug, setBookSlug] = useState("genesis");
  const [chapterNumber, setChapterNumber] = useState(1);
  const [chapterData, setChapterData] = useState<ChapterResponse | null>(null);
  const [chapterLoading, setChapterLoading] = useState(true);
  const [chapterError, setChapterError] = useState("");
  const [chapterRetry, setChapterRetry] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchMoreLoading, setSearchMoreLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchMoreError, setSearchMoreError] = useState("");
  const [selectedVerse, setSelectedVerse] = useState<number | null>(null);
  const [readingChapter, setReadingChapter] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [chapterDialogBook, setChapterDialogBook] = useState<BibleBook | null>(null);
  const [recentChapters, setRecentChapters] = useState<RecentChapter[]>([]);
  const [recentChaptersLoaded, setRecentChaptersLoaded] = useState(false);
  const [recentStorageError, setRecentStorageError] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const chapterDialogRef = useRef<HTMLDialogElement>(null);
  const chapterHeadingRef = useRef<HTMLHeadingElement>(null);

  const selectedBook = useMemo(
    () => books.find((book) => book.slug === bookSlug) ?? books[0],
    [bookSlug],
  );
  const groupedBooks = useMemo(
    () =>
      testaments.map((testament) => ({
        ...testament,
        genres: [
          ...new Set(
            books
              .filter((book) => book.testament === testament.key)
              .map((book) => book.genre),
          ),
        ],
      })),
    [],
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_CHAPTERS_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) {
          throw new Error("El historial guardado no tiene el formato esperado.");
        }

        const savedItems: unknown[] = parsed;
        const seen = new Set<string>();
        const valid = savedItems.filter((item): item is RecentChapter => {
          if (
            typeof item !== "object" ||
            item === null ||
            !("slug" in item) ||
            !("chapter" in item) ||
            typeof item.slug !== "string" ||
            typeof item.chapter !== "number" ||
            !Number.isInteger(item.chapter)
          ) {
            return false;
          }
          const book = books.find((candidate) => candidate.slug === item.slug);
          const key = `${item.slug}-${item.chapter}`;
          if (
            !book ||
            item.chapter < 1 ||
            item.chapter > book.chapterCount ||
            seen.has(key)
          ) {
            return false;
          }
          seen.add(key);
          return true;
        });
        setRecentChapters(valid.slice(0, RECENT_CHAPTERS_LIMIT));
      }
    } catch {
      setRecentStorageError("No pudimos leer el historial guardado en este dispositivo.");
    }
    setRecentChaptersLoaded(true);
  }, []);

  useEffect(() => {
    if (!recentChaptersLoaded) return;
    try {
      window.localStorage.setItem(
        RECENT_CHAPTERS_KEY,
        JSON.stringify(recentChapters),
      );
      setRecentStorageError("");
    } catch {
      setRecentStorageError("No pudimos guardar el historial en este dispositivo.");
    }
  }, [recentChapters, recentChaptersLoaded]);

  useEffect(() => {
    const dialog = chapterDialogRef.current;
    if (!dialog) return;

    if (chapterDialogBook && !dialog.open) {
      dialog.showModal();
      dialog
        .querySelector<HTMLButtonElement>("[data-initial-focus]")
        ?.focus();
    } else if (!chapterDialogBook && dialog.open) {
      dialog.close();
    }
  }, [chapterDialogBook]);

  useEffect(() => {
    if (!readingChapter) return;
    const frame = window.requestAnimationFrame(() => {
      chapterHeadingRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [readingChapter]);

  useEffect(() => {
    const controller = new AbortController();
    setChapterLoading(true);
    setChapterError("");

    fetch(`/api/books/${bookSlug}?chapter=${chapterNumber}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as ChapterResponse & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "No se pudo cargar el capítulo.");
        if (data.book.slug !== bookSlug || data.chapter.number !== chapterNumber) {
          throw new Error("La respuesta no corresponde al capítulo elegido. Inténtalo de nuevo.");
        }
        return data;
      })
      .then(setChapterData)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setChapterError(
          error instanceof Error ? error.message : "No se pudo cargar el capítulo.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setChapterLoading(false);
      });

    return () => controller.abort();
  }, [bookSlug, chapterNumber, chapterRetry]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    const query = searchText.trim();
    if (query.length < 2) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchError("");
      setSearchMoreError("");
      setSearchLoading(false);
      return;
    }

    setSearchResults([]);
    setSearchTotal(0);
    setSearchMoreError("");
    setSearchMoreLoading(false);
    setSearchLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      setSearchError("");
      fetch(`/api/search?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          const data = (await response.json()) as {
            results?: SearchResult[];
            total?: number;
            error?: string;
          };
          if (!response.ok) throw new Error(data.error ?? "No se pudo completar la búsqueda.");
          return {
            results: data.results ?? [],
            total: data.total ?? 0,
          };
        })
        .then(({ results, total }) => {
          setSearchResults(results);
          setSearchTotal(total);
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setSearchError(
            error instanceof Error ? error.message : "No se pudo completar la búsqueda.",
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearchLoading(false);
        });
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchText]);

  const loadMoreResults = async () => {
    const query = searchText.trim();
    const controller = new AbortController();
    setSearchMoreLoading(true);
    setSearchMoreError("");

    try {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(query)}&offset=${searchResults.length}`,
        { signal: controller.signal },
      );
      const data = (await response.json()) as {
        results?: SearchResult[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "No se pudieron cargar más resultados.");
      if (searchInputRef.current?.value.trim() !== query) return;
      setSearchResults((current) => [...current, ...(data.results ?? [])]);
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSearchMoreError(
        error instanceof Error ? error.message : "No se pudieron cargar más resultados.",
      );
    } finally {
      setSearchMoreLoading(false);
    }
  };

  useEffect(() => {
    if (
      selectedVerse === null ||
      chapterData?.book.slug !== bookSlug ||
      chapterData.chapter.number !== chapterNumber
    ) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`verse-${selectedVerse}`)?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "center",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [bookSlug, chapterData, chapterNumber, selectedVerse]);

  const rememberChapter = useCallback((book: BibleBook, chapter: number) => {
    setRecentChapters((current) => [
      { slug: book.slug, chapter },
      ...current.filter(
        (item) => item.slug !== book.slug || item.chapter !== chapter,
      ),
    ].slice(0, RECENT_CHAPTERS_LIMIT));
  }, []);

  const selectChapter = useCallback((
    book: BibleBook,
    chapter: number,
    verse: number | null = null,
  ) => {
    setBookSlug(book.slug);
    setChapterNumber(chapter);
    setSelectedVerse(verse);
    setReadingChapter(true);
    setChapterDialogBook(null);
    rememberChapter(book, chapter);
  }, [rememberChapter]);

  const selectBook = useCallback((book: BibleBook) => {
    setChapterDialogBook(book);
  }, []);

  const returnToBooks = useCallback(() => {
    setReadingChapter(false);
    setSelectedVerse(null);
    setChapterDialogBook(null);
  }, []);

  const goHome = useCallback(() => {
    returnToBooks();
    setSearchText("");
    setSearchResults([]);
    setSearchTotal(0);
    setSearchError("");
    setSearchMoreError("");
  }, [returnToBooks]);

  const clearSearch = () => {
    setSearchText("");
    setSearchResults([]);
    setSearchTotal(0);
    setSearchError("");
    setSearchMoreError("");
    searchInputRef.current?.focus();
  };

  const openSearchResult = (result: SearchResult) => {
    const book = books.find((candidate) => candidate.slug === result.slug);
    if (!book) return;
    selectChapter(book, result.chapter, result.verse);
    setSearchText("");
    setSearchResults([]);
    setSearchError("");
  };

  const moveChapter = (direction: -1 | 1) => {
    const bookIndex = books.findIndex((book) => book.slug === bookSlug);
    const targetChapter = chapterNumber + direction;

    if (targetChapter >= 1 && targetChapter <= selectedBook.chapterCount) {
      selectChapter(selectedBook, targetChapter);
      return;
    }

    const adjacentBook = books[bookIndex + direction];
    if (!adjacentBook) return;

    selectChapter(
      adjacentBook,
      direction === 1 ? 1 : adjacentBook.chapterCount,
    );
  };

  const searchPanelOpen = searchText.trim().length > 0;
  const visibleChapter = chapterData?.book.slug === bookSlug &&
    chapterData.chapter.number === chapterNumber
    ? chapterData.chapter
    : null;

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="topbar-search-group">
          <button
            aria-controls="main-navigation"
            aria-label={sidebarCollapsed ? "Expandir menú principal" : "Contraer menú principal"}
            aria-pressed={sidebarCollapsed}
            className="sidebar-toggle"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            title={sidebarCollapsed ? "Expandir menú" : "Contraer menú"}
            type="button"
          >
            {sidebarCollapsed
              ? <PanelLeftOpen size={19} aria-hidden="true" />
              : <PanelLeftClose size={19} aria-hidden="true" />}
          </button>
          <div className="header-search">
            <label className="search-field">
              <Search size={19} strokeWidth={1.9} aria-hidden="true" />
              <span className="sr-only">Buscar en todos los versículos</span>
              <input
                autoComplete="off"
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Buscar una palabra o frase…"
                ref={searchInputRef}
                type="search"
                value={searchText}
              />
              {searchText && (
                <button
                  aria-label="Limpiar búsqueda"
                  className="clear-search"
                  onClick={clearSearch}
                  type="button"
                >
                  <X size={16} />
                </button>
              )}
              <kbd aria-hidden="true">Ctrl K</kbd>
            </label>
            {searchPanelOpen && (
              <section
                aria-label="Resultados de búsqueda"
                aria-live="polite"
                className="search-panel"
              >
                <div className="search-panel-heading">
                  <span>
                    {searchText.trim().length < 2
                      ? "Escribe al menos 2 caracteres"
                      : searchLoading
                        ? "Buscando en toda la Biblia"
                        : searchError
                          ? "Búsqueda"
                          : `${searchResults.length} resultados`}
                  </span>
                  {searchText.trim().length >= 2 && (
                    <span className="search-scope">Reina-Valera</span>
                  )}
                </div>
                {searchLoading && (
                  <div className="search-loading" aria-busy="true">
                    <span className="skeleton search-skeleton" />
                    <span className="skeleton search-skeleton" />
                    <span className="skeleton search-skeleton" />
                  </div>
                )}
                {searchError && <p className="search-message error-message">{searchError}</p>}
                {!searchLoading && !searchError && searchResults.length === 0 &&
                  searchText.trim().length >= 2 && (
                    <p className="search-message">
                      No encontramos coincidencias. Prueba otra palabra o frase.
                    </p>
                  )}
                {!searchLoading && searchResults.length > 0 && (
                  <ul className="search-results">
                    {searchResults.map((result) => (
                      <li key={`${result.slug}-${result.chapter}-${result.verse}`}>
                        <button
                          className="search-result"
                          onClick={() => openSearchResult(result)}
                          type="button"
                        >
                          <span className="result-reference">
                            {result.book} {result.chapter}:{result.verse}
                          </span>
                          <span className="result-text">{result.text}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {searchResults.length > 0 && searchResults.length < searchTotal && (
                  <div className="more-results">
                    <span>
                      {searchResults.length} de {searchTotal} coincidencias
                    </span>
                    <button
                      disabled={searchMoreLoading}
                      onClick={loadMoreResults}
                      type="button"
                    >
                      {searchMoreLoading
                        ? "Cargando…"
                        : searchMoreError
                          ? "Reintentar"
                          : "Cargar más"}
                    </button>
                    {searchMoreError && (
                      <p className="error-message">{searchMoreError}</p>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
        <span className="topbar-note">
          <BookOpen size={15} strokeWidth={1.8} aria-hidden="true" />
          <span>{library.totals.books} libros para explorar</span>
        </span>
      </header>

      <div className={`workspace${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
        <aside
          aria-label="Navegación principal"
          className={`book-rail${sidebarCollapsed ? " is-collapsed" : ""}`}
          id="main-navigation"
        >
          <div className="rail-header">
            <a aria-label="Lumbre, ir al inicio" className="brand" href="/">
              <span className="brand-mark" aria-hidden="true">
                <Feather size={20} strokeWidth={2} />
              </span>
              <span className="brand-name">lumbre</span>
            </a>
          </div>
          <button
            aria-label="Inicio"
            aria-current={!readingChapter ? "page" : undefined}
            className={`home-nav${!readingChapter ? " is-active" : ""}`}
            onClick={goHome}
            type="button"
          >
            <House size={18} aria-hidden="true" />
            <span>Inicio</span>
          </button>
          <section aria-label="Recientes" className="recent-section">
            <div className="recent-heading">
              <BookOpen size={16} aria-hidden="true" />
              <h2>Recientes</h2>
            </div>
            {recentStorageError && (
              <p className="recent-storage-error" role="status">
                {recentStorageError}
              </p>
            )}
            {recentChapters.length > 0 ? (
              <ol className="recent-list">
                {recentChapters.map((recent) => {
                  const book = books.find((candidate) => candidate.slug === recent.slug);
                  if (!book) return null;
                  return (
                    <li key={`${recent.slug}-${recent.chapter}`}>
                      <button
                        aria-label={`Abrir ${book.name}, capítulo ${recent.chapter}`}
                        className="recent-link"
                        onClick={() => selectChapter(book, recent.chapter)}
                        type="button"
                      >
                        <span className="recent-reference">
                          {book.name} <span>{recent.chapter}</span>
                        </span>
                        <ChevronRight size={15} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="recent-empty">Los capítulos que leas aparecerán aquí.</p>
            )}
          </section>
          <div className="rail-footer">
            <span className="source-dot" />
            Reina-Valera · {library.totals.chapters.toLocaleString("es")}
            {" "}capítulos
          </div>
        </aside>

        <section className="reading-area">
          {!readingChapter ? (
            <section aria-label="Libros de la Biblia" className="dashboard-home">
              <div className="dashboard-heading">
                <div>
                  <p className="eyebrow">Tu biblioteca</p>
                  <h1>Encuentra tu próximo capítulo</h1>
                  <p>Explora los 66 libros de la Biblia Reina-Valera.</p>
                </div>
                <span className="dashboard-book-total">
                  <BookOpen size={17} aria-hidden="true" />
                  {library.totals.books} libros
                </span>
              </div>
              <div className="testament-directory">
                {groupedBooks.map((testament) => (
                  <section
                    aria-labelledby={`testament-${testament.key}`}
                    className={`directory-testament testament-${testament.key.toLowerCase()}`}
                    key={testament.key}
                  >
                    <header className="directory-testament-heading">
                      <div>
                        <p>{testament.key === "AT" ? "39 libros" : "27 libros"}</p>
                        <h2 id={`testament-${testament.key}`}>
                          {testament.label}
                        </h2>
                      </div>
                      <span aria-hidden="true">
                        {testament.key === "AT" ? "AT" : "NT"}
                      </span>
                    </header>
                    <div className="directory-genres">
                      {testament.genres.map((genre, genreIndex) => (
                        <section
                          className="directory-genre genre-group"
                          data-tone={genreIndex % 6}
                          key={genre}
                        >
                          <h3>{genre}</h3>
                          <div className="directory-book-grid">
                            {books
                              .filter(
                                (book) =>
                                  book.testament === testament.key &&
                                  book.genre === genre,
                              )
                              .map((book) => (
                                <button
                                  aria-label={`${book.name}, ${book.chapterCount} capítulos. Elegir capítulo`}
                                  className="directory-book"
                                  key={book.slug}
                                  onClick={() => selectBook(book)}
                                  type="button"
                                >
                                  <span>{book.name}</span>
                                  <span className="directory-book-count">
                                    {book.chapterCount}{" "}
                                    {book.chapterCount === 1 ? "capítulo" : "capítulos"}
                                  </span>
                                </button>
                              ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </section>
          ) : (
          <>
          <p aria-atomic="true" aria-live="polite" className="sr-only">
            {chapterLoading
              ? `Cargando ${selectedBook.name}, capítulo ${chapterNumber}`
              : chapterError
                ? chapterError
                : `${selectedBook.name}, capítulo ${chapterNumber}`}
          </p>
          <div className="reader-content">
            <button className="back-to-books" onClick={returnToBooks} type="button">
              <ArrowLeft size={17} aria-hidden="true" />
              Volver a los libros
            </button>
            <div className="reading-intro">
              <div className="reading-heading">
                <span className="chapter-kicker">
                  {selectedBook.testament === "AT"
                    ? "Antiguo Testamento"
                    : "Nuevo Testamento"}
                </span>
                <h1 ref={chapterHeadingRef} tabIndex={-1}>
                  {selectedBook.name}
                  <span>{chapterNumber}</span>
                </h1>
                <p className="chapter-meta">
                  {selectedBook.genre}
                  <span aria-hidden="true" />
                  {selectedBook.chapterCount} capítulos
                </p>
              </div>
              <div aria-label="Cambiar capítulo" className="chapter-nav">
                <button
                  aria-label="Capítulo anterior"
                  className="icon-button"
                  disabled={
                    bookSlug === books[0].slug && chapterNumber === 1
                  }
                  onClick={() => moveChapter(-1)}
                  type="button"
                >
                  <ChevronLeft size={19} />
                </button>
                <span>
                  {chapterNumber} <span className="chapter-nav-of">/</span>{" "}
                  {selectedBook.chapterCount}
                </span>
                <button
                  aria-label="Capítulo siguiente"
                  className="icon-button"
                  disabled={
                    bookSlug === books[books.length - 1].slug &&
                    chapterNumber === selectedBook.chapterCount
                  }
                  onClick={() => moveChapter(1)}
                  type="button"
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>

            <div aria-label="Seleccionar capítulo" className="chapter-strip">
              {Array.from({ length: selectedBook.chapterCount }, (_, index) => {
                const chapter = index + 1;
                return (
                  <button
                    aria-current={chapter === chapterNumber ? "true" : undefined}
                    className={chapter === chapterNumber ? "chapter-chip is-active" : "chapter-chip"}
                    key={chapter}
                    onClick={() => selectChapter(selectedBook, chapter)}
                    type="button"
                  >
                    {chapter}
                  </button>
                );
              })}
            </div>

            <article
              aria-busy={chapterLoading}
              aria-label={`${selectedBook.name}, capítulo ${chapterNumber}`}
              className="chapter-paper"
            >
              {chapterLoading && <SkeletonVerses />}
              {!chapterLoading && chapterError && (
                <div className="chapter-state">
                  <h2>No pudimos cargar este capítulo</h2>
                  <p>{chapterError}</p>
                  <button
                    className="text-button"
                    onClick={() => setChapterRetry((value) => value + 1)}
                    type="button"
                  >
                    Volver a intentar
                  </button>
                </div>
              )}
              {!chapterLoading && !chapterError && visibleChapter && (
                <div className="verses">
                  {visibleChapter.verses.map((verse, index) => (
                    <p
                      className={`verse${selectedVerse === verse.n ? " is-selected" : ""}${index === 0 ? " first-verse" : ""}`}
                      id={`verse-${verse.n}`}
                      key={verse.n}
                    >
                      <sup>{verse.n}</sup>
                      <span>{verse.text}</span>
                    </p>
                  ))}
                </div>
              )}
              {!chapterLoading && !chapterError && (
                <footer className="chapter-footer">
                  <span>{selectedBook.name} {chapterNumber}</span>
                  <span>{visibleChapter?.verses.length ?? 0} versículos</span>
                </footer>
              )}
            </article>
          </div>
          </>
          )}
        </section>
      </div>
      <dialog
        aria-labelledby="book-chapters-title"
        className="chapter-dialog"
        onCancel={() => setChapterDialogBook(null)}
        onClose={() => setChapterDialogBook(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setChapterDialogBook(null);
          }
        }}
        ref={chapterDialogRef}
      >
        <div className="dialog-grip" aria-hidden="true" />
        <header className="chapter-dialog-heading">
          <div>
            <p className="eyebrow">
              {chapterDialogBook?.testament === "NT"
                ? "Nuevo Testamento"
                : "Antiguo Testamento"}
            </p>
            <h2 id="book-chapters-title">
              {chapterDialogBook?.name ?? "Capítulos"}
            </h2>
            <p className="chapter-dialog-count">
              {chapterDialogBook?.chapterCount ?? 0} capítulos
            </p>
          </div>
          <button
            aria-label="Cerrar selección de capítulos"
            className="dialog-close"
            onClick={() => setChapterDialogBook(null)}
            type="button"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        {chapterDialogBook && (
          <div
            aria-label={`Capítulos de ${chapterDialogBook.name}`}
            className="chapter-square-grid"
            role="group"
          >
            {Array.from(
              { length: chapterDialogBook.chapterCount },
              (_, index) => {
                const chapter = index + 1;
                return (
                  <button
                    aria-label={`Capítulo ${chapter}`}
                    className="chapter-square"
                    data-initial-focus={chapter === 1 ? "" : undefined}
                    key={chapter}
                    onClick={() => selectChapter(chapterDialogBook, chapter)}
                    type="button"
                  >
                    {chapter}
                  </button>
                );
              },
            )}
          </div>
        )}
      </dialog>
    </main>
  );
}
