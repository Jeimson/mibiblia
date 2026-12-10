"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="fatal-error">
      <p className="eyebrow">Biblioteca</p>
      <h1>No pudimos abrir la lectura</h1>
      <p>Vuelve a intentarlo; tus libros y capítulos siguen aquí.</p>
      <button className="primary-button" onClick={reset} type="button">
        Intentar de nuevo
      </button>
    </main>
  );
}
