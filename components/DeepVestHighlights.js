const flagship = (
  <>
    <path d="M51 4v53M18 54l20-34m40 1 16 32" strokeWidth="1.5" />
    <path d="M50 5C39 0 33 10 20 7c12 12 20-1 30 6Z" fill="#db5423" stroke="none" />
    <path d="M29 19h51q-8 12 2 31-24-5-58 1 13-17 5-32Z" fill="#fff9e8" />
    <path d="M24 19h60M38 20q6 13-5 29m34-29q-5 11 6 28" strokeWidth="1.4" />
    <g transform="translate(52 34)" fill="currentColor" stroke="none">
      <circle r="3" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M0-12 2-4 0-3.5-2-4Z" transform={`rotate(${i * 45})`} />
      ))}
    </g>
    <path d="M11 44Q6 71 40 71h45l17-9-11 1q7-6 8-17-11 12-53 11-27-1-35-13Z" fill="currentColor" />
    <path d="M15 53q15 12 44 9t35-8M26 65q25 7 63-2" stroke="#ffdc9a" strokeWidth="1.5" />
    <path d="M22 57q-17-19-15-24 2-5 7 0M97 47l6-7" fill="none" />
    <path d="M38 58 28 73m21-15L39 73m21-15L50 73m21-16L61 72m21-16L72 71" stroke="#bc6729" />
    <path d="M4 75h71m6 0h16m-75 4h24m9 0h12" strokeWidth="1.5" />
  </>
);

const analysis = (
  <>
    <path d="M23 6h64q8 0 8 9v5H24Z" fill="#f7cb83" />
    <path d="M23 6h64q-7 0-7 8v52q0 9-8 9H17q7 0 7-9V15q0-9-7-9Z" fill="#fff9e8" />
    <path d="M12 62h55v4q0 9 7 9H19q-7 0-7-9ZM18 6q-6 0-6 9v5h12v-5q0-9-6-9Z" fill="#ffde9f" />
    <path d="M17 66h46m-45 4h46M29 13v44" strokeWidth="1" />
    <path d="M35 16h36m-36 5h21M35 54h36" />
    <path d="M35 50V39h7v11Zm14 0V34h7v16Zm14 0V29h7v21Z" fill="currentColor" stroke="none" />
    <path d="m35 34 13-6 6 1 16-9" stroke="#ce4d20" strokeWidth="2.6" />
    <circle cx="82" cy="57" r="17" fill="#fff9e8" />
    <path d="M82 44a13 13 0 1 0 13 13H82Z" fill="#174c9b" stroke="none" />
    <path d="M85 43v11h11Q94 45 85 43Z" fill="#ed8d2f" stroke="none" />
  </>
);

const wingedCoin = (
  <>
    {[1, -1].map(side => (
      <g key={side} transform={`translate(54 0) scale(${side} 1)`}>
        <path d="M14 31C20 18 34 26 51 9q-1 13-9 17l5-1q-3 9-11 12l5-1q-5 13-24 14Z" fill="#fff9e8" />
        <path d="M15 34C24 23 40 32 51 9M17 39q3-6 15-7l10-6M20 43q7-1 16-6M23 46l11-4" strokeWidth="1.65" />
      </g>
    ))}
    <circle cx="54" cy="42" r="24" fill="#ffda87" />
    <circle cx="54" cy="42" r="20" strokeWidth="1.6" strokeDasharray="1 3" />
    <path d="M62 34c-3-5-16-5-16 2 0 8 16 4 16 12 0 7-12 8-17 2M54 27v30" strokeWidth="3.5" />
    <path d="M36 71h36m-26 5h16" strokeWidth="1.5" />
  </>
);

const highlights = [
  [flagship, "Thought of and led what became DeepVest’s flagship product."],
  [analysis, "Converted complex financial analyses into digestible UI."],
  [wingedCoin, "Led optimizations that saved thousands a month and improved product speed."],
];

export default function DeepVestHighlights() {
  return (
    <ul className="deepvest-highlights" aria-label="My contributions">
      {highlights.map(([drawing, caption]) => (
        <li key={caption}>
          <svg aria-hidden="true" viewBox="0 0 108 82" fill="none" stroke="currentColor"
            strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
            {drawing}
          </svg>
          <span>{caption}</span>
        </li>
      ))}
    </ul>
  );
}
