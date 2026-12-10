export default function Loading() {
  return (
    <main className="app-shell" aria-label="Cargando biblioteca">
      <header className="topbar">
        <div className="brand-skeleton skeleton" />
      </header>
      <div className="workspace">
        <aside className="book-rail">
          <div className="skeleton rail-skeleton" />
          <div className="skeleton rail-skeleton" />
          <div className="skeleton rail-skeleton" />
        </aside>
        <section className="reader loading-reader" aria-busy="true">
          <div className="skeleton title-skeleton" />
          <div className="skeleton line-skeleton" />
          <div className="skeleton line-skeleton short" />
          <div className="skeleton verse-skeleton" />
        </section>
      </div>
    </main>
  );
}
