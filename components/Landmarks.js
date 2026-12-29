import { memo } from "react";

// Draw a single wedge of seats and repeat it around the orchestra.
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
const point = (r, a) => `${(r * Math.sin(a)).toFixed(2)},${(-r * Math.cos(a)).toFixed(2)}`;
const arc = (r, half = 1.616) =>
  `M${point(r, -half)}A${r} ${r} 0 ${half * 2 > Math.PI ? 1 : 0} 1 ${point(r, half)}`;
const spoke = (start, end, a) => `M${point(start, a)}L${point(end, a)}`;

const angle = 3.204 / 11;
const rows = Array.from({ length: 23 }, (_, i) => {
  const r = 63 + i * 4.7 + (i > 12 ? 9 : 0);
  const half = angle / 2 - 2 / r;
  const count = Math.floor(r / 22);
  return {
    top: arc(r, half),
    edge: arc(r + 1.8, half),
    shade: arc(r + 2.5, half),
    joints: repeat(count, j => spoke(r, r + 4, half * (2 * (j + (i % 2 ? .6 : .3)) / count - 1))),
  };
});
const ticks = repeat(141, i => spoke(181, i % 10 ? 184 : 190, (i - 70) * 3.22 / 140));

export const Theatre = memo(function Theatre() {
  return (
    <svg viewBox="0 0 480 256" fill="none" stroke="currentColor">
      <defs>
        <g id="theatre-seating">
          <path d={spoke(63, 177, -angle / 2) + spoke(63, 177, angle / 2)} strokeWidth=".8" />
          <path d={rows.map(row => row.top).join("")} strokeWidth="1.7" opacity=".91" />
          <path d={rows.map(row => row.edge).join("")} strokeWidth=".55" opacity=".6" />
          <path d={rows.map(row => row.shade).join("")} strokeWidth="1.3" opacity=".65" strokeDasharray=".75 2.8" />
          <path d={rows.map(row => row.joints).join("")} strokeWidth=".7" opacity=".8" />
        </g>
      </defs>
      <path d="M20 193H460 M240 4V252 M47 211h386" strokeWidth=".75" opacity=".68" strokeDasharray="3 4" />
      <path d="M36 193h8m-4 -4v8M436 193h8m-4 -4v8" stroke="var(--blue)" strokeWidth=".8" opacity=".64" />
      <g transform="translate(240 193) scale(1 .93)">
        <path d={arc(190)} strokeWidth=".8" opacity=".6" strokeDasharray="1 4" />
        <path d={ticks} strokeWidth=".7" opacity=".8" />
        {Array.from({ length: 11 }, (_, i) => (
          <use key={i} href="#theatre-seating" transform={`rotate(${(i - 5) * angle * 180 / Math.PI})`} />
        ))}
        <path d={arc(179) + arc(177) + arc(58) + arc(130)} strokeWidth="1.2" />
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} className="theatre-echo" d={arc(15 + i * 7, 1.38)}
            strokeWidth={1.8 - i * .15} opacity={1 - i * .08} style={{ transitionDelay: `${i * 35}ms` }} />
        ))}
      </g>
      <circle cx="240" cy="193" r="6" fill="currentColor" stroke="none" />
      <path d="M19 205H461" strokeWidth=".6" opacity=".7" />
      <path d="M123 215h234v15H123Z M132 213h216v-6H132Z M170 230v6h140v-6 M205 236v5h70v-5" strokeWidth="1.2" />
      <path d="M127 216h230" strokeWidth="13" strokeDasharray="4 4.7" transform="translate(-2 6.5)" opacity=".75" />
    </svg>
  );
});

export const Temple = memo(function Temple() {
  return (
    <>
      <svg viewBox="0 0 480 256" fill="none" stroke="currentColor">
        <path d={repeat(11, i => `M${90 + 30 * i} 22v212`) + repeat(7, i => `M65 ${38 + 30 * i}h350`)}
          strokeWidth=".6" opacity=".17" />
        <path d="M22 215H458 M240 3V253 M75 58h330 M75 173h330" strokeWidth=".85" opacity=".65" strokeDasharray="3 4" />
        <path d="M85 58v157M395 58v157M112 230h256M112 222v15M368 222v15 M81 58h8M85 54v8 M391 58h8M395 54v8 M81 215h8M85 211v8 M391 215h8M395 211v8"
          strokeWidth=".8" opacity=".56" />
        <path d={repeat(7, i => `M${112 + 42.66 * i} 227v6`)} strokeWidth=".85" />
        <circle cx="240" cy="230" r="2.9" fill="var(--sun)" />
        <path d="M55 215A185 185 0 0 1 425 215" strokeWidth=".8" opacity=".5" strokeDasharray="2 4" />
        <path d="M89 215A151 151 0 0 1 391 215" strokeWidth=".65" opacity=".55" />
      </svg>
      <div className="doric-print"><span /><span /><span /></div>
    </>
  );
});

// The smaller prints share the measuring marks of the two plans.
const drawings = {
  search: (
    <g transform="rotate(-42 49 42)">
      <path d="M45 72v10h8V72M43 78h12v4H43zM44 82h10v24q-5 5-10 0Z" fill="var(--paper)" />
      <path d="M47 83v23m3-23v24m2-24v24M44 102h10m-10 2h10" strokeWidth=".9" />
      <circle cx="49" cy="42" r="32" fill="var(--paper)" />
      <circle cx="49" cy="42" r="29" strokeWidth=".8" />
      <circle cx="49" cy="42" r="27" />
      <g transform="rotate(42 49 42)">
        <path d="M27 42h44M31 37v10m4-14v18m4-22v26m4-18v10m4-13v16m4-22v28m4-34v40m4-30v20m4-16v12m4-10v8" />
        <path d="M32 30q6-9 15-9M51 63q9-1 14-8" strokeWidth=".8" />
      </g>
    </g>
  ),
  traffic: (
    <>
      <path d="M10 92h100v4H10zM14 89h92M13 62Q58 54 87 7l-2 11m2-11-10 5" />
      {[16, 25, 39, 59].map((h, i) => (
        <g key={h} transform={`translate(${18 + i * 23} ${89 - h})`} fill="var(--paper)">
          <path d={`M1 0h13v${h}H1zM-2 -4h19v4H-2zM-1 1h17l-2 3H1z`} />
          <path d={repeat(4, j => `M${4 + 2.5 * j} 5v${h - 6}`)} strokeWidth=".85" />
        </g>
      ))}
    </>
  ),
  business: (
    <>
      {[0, 1, 2, 3, 4].map(i => (
        <g key={i} transform={`translate(38 ${86 - i * 8})`} fill="var(--paper)">
          <path d="M-25 -7v7a25 7 0 0 0 50 0v-7" />
          <ellipse cy="-7" rx="25" ry="7" />
          <path d="M-21 -3v6m4-5v6m4-5v6m4-5v6m4-5v6m4-5v6m4-6v6m4-7v6m4-7v6m4-7v6" strokeWidth=".85" />
        </g>
      ))}
      <ellipse cx="38" cy="47" rx="18" ry="4" strokeWidth="1" />
      <g transform="translate(75 59)" fill="var(--paper)">
        <circle r="34" />
        <circle r="31" strokeDasharray="1 2" />
        <circle r="28" />
        <path d={repeat(8, i => spoke(7, i % 2 ? 17 : 22, i * Math.PI / 4))} strokeWidth="3" />
        <path d={repeat(8, i => spoke(10, 17, (i + .5) * Math.PI / 4))} strokeWidth=".9" />
        <circle r="4" fill="currentColor" />
      </g>
    </>
  ),
  time: (
    <>
      <path d="M27 10h66v5H27zM31 15h58v4H31zM27 93h66v5H27zM31 89h58v4H31z" fill="var(--paper)" />
      <path d="M32 19v70m4 0V19m48 0v70m4 0V19" />
      <path d="M42 19c0 26 15 26 15 35S42 63 42 89h36c0-26-15-26-15-35s15-9 15-35Z" fill="var(--paper)" />
      <path d="M47 31h26l-5 9-8 9-8-9ZM46 86l14-11 14 11Z" fill="currentColor" />
      <path d="M60 48v26" strokeDasharray="1 3" />
      <path d="M27 12h66M27 96h66M34 21v66M86 21v66" strokeWidth=".9" strokeDasharray="1 2" />
      <path d="M49 33h22M50 36h20M53 39h14M56 42h8M55 81h10M51 84h18" strokeWidth=".85" stroke="var(--paper)" />
    </>
  ),
  report: (
    <>
      <path d="M23 12h72q9 0 9 10v4H32q-9 0-9-14Z" fill="var(--paper)" />
      <path d="M21 12q8 0 8 9v64q0 11 10 11h44q6 0 6-10V20q0-8 8-8Z" fill="var(--paper)" />
      <path d="M19 82h60q0 14 6 14H25q-8 0-8-9v-5Z" fill="var(--paper)" />
      <path d="M36 22h46V76H36Z M40 27h25M40 31h38M40 63h38M40 67h38M40 71h21" strokeWidth="1" />
      <path d="M51 38a10 10 0 1 0 10 10H51Zm3-3v10h10A10 10 0 0 0 54 35Z" />
      <path d="M43 45v7m3-11v14m3-15v16m3-6v6m3-6v5m3-5v3M68 40h10M68 44h10M68 48h10M68 52h10M68 56h6M19 91h60M20 93h60" strokeWidth="1" />
    </>
  ),
  plan: (
    <>
      <path d="M11 25h38q8 0 11 5 3-5 11-5h38v66H71l-11 4-11-4H11Z" fill="var(--paper)" />
      <path d="M15 21h35q7 0 10 5 3-5 10-5h35v66H70l-10 4-10-4H15Z" fill="var(--paper)" />
      <path d="M20 16h27q10 0 13 5 3-5 13-5h27v67H73q-10 0-13 6-3-6-13-6H20ZM60 21v68" fill="var(--paper)" />
      <path d="M26 26h17M26 32h26M26 38h26M26 44h26M26 50h26M26 56h26M26 62h26M26 68h26M26 74h16M45 38v24M71 67h20M71 72h16" strokeWidth="1.1" />
      <path d="M68 39l13-9 13 9ZM68 42h26M69 56h24M67 60h28M71 44v10m4-10v10m6-10v10m6-10v10m4-10v10" />
    </>
  ),
};

export function StoryDrawing({ name }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 108" stroke="currentColor" fill="none" strokeWidth="1.75" strokeLinejoin="round">
      <g opacity=".48" strokeWidth=".8">
        <circle cx="60" cy="54" r="48" strokeDasharray="2 3" />
        <path d="M2 54h116M60 0v108" strokeDasharray="4 4" />
        <path d="M12 50v8m96-8v8M56 6h8m-8 96h8" />
      </g>
      {drawings[name]}
    </svg>
  );
}
