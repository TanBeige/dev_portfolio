// Small silhouettes for the order buttons, including the crossed swords
// that mark the game in the main navigation.
export default function UnitMark({ unit = "s" }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
      {unit === "p" ? (
        <>
          {[0, 8].map(x => (
            <g key={x} transform={`translate(${x} 0) rotate(33 12 16)`}>
              <path d="M12-1 15.4 7 13 10 13 31H11V10L8.6 7ZM12 2 10.3 7 12 8.7Z" fillRule="evenodd" />
              <path d="M10 10h4v1h-4z" />
            </g>
          ))}
        </>
      ) : unit === "s" ? (
        [false, true].map(mirror => (
          <g key={String(mirror)} transform={mirror ? "translate(32 0) scale(-1 1)" : undefined}>
            <path fillRule="evenodd" d="M2 2 8 4 24 20 20 24 4 8ZM5 5 7 6 21 20 20 21Z" />
            <path d="m18 25 7-7 1.8 1.8-2.6 2.5 3.9 3.9 1.3-.3 1.3 1.3-3.5 3.5-1.3-1.3.3-1.3-3.9-3.9-2.5 2.6z" />
          </g>
        ))
      ) : (
        <path fillRule="evenodd" d="M5 30C9 24 18 21 15 14l-5 5c-3 3-8-2-6-5L12 5l.8-4 4.3 4.1C24 5 30 11 29 19l-2.7-2.3c.2 5-3.4 9-1 13ZM18 7q8 3 4 12-3 6-1.4 9 1.4-5 4-9Q28 9 18 7ZM12 10a1.4 1.4 0 1 0 2.8 0A1.4 1.4 0 0 0 12 10Z" />
      )}
    </svg>
  );
}
