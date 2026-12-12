"use client";

/**
 * Last-resort page when even the root layout fails. It renders its own
 * document without the app's stylesheet, so it's styled inline (Neon look).
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#07071a",
          color: "#f4f7ff",
          fontFamily: "system-ui, sans-serif",
          padding: "1rem",
        }}
      >
        <title>Jogo: something went wrong</title>
        <main style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ color: "#9aa3c7", margin: "0 0 20px" }}>
            Jogo couldn&apos;t load. Your games are safe. Please try again.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              background: "#39ff14",
              color: "#07071a",
              border: 0,
              borderRadius: 12,
              padding: "12px 20px",
              fontWeight: 700,
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
