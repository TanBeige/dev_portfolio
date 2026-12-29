import { Trireme } from "./Fleet";
import { Water } from "./Seascape";

export function BeaconDial({ target }) {
  return (
    <svg className="beacon-dial" viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="100" cy="100" r="57" opacity=".35" strokeDasharray="1 4" />
      <circle cx="100" cy="100" r="67" strokeWidth=".7" opacity=".72" />
      {Array.from({ length: 72 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 5} 100 100)`} d={i % 3 ? "M100 29v-2" : "M100 29v-6"} />
      ))}
      {[0, 1, 2, 3].map(i => (
        <path key={i} transform={`rotate(${35 + i * 30} 100 100)`} fill={target === i ? "currentColor" : "none"}
          d="M100 12L102 20L108 22L102 24L100 33L98 24L92 22L98 20Z" />
      ))}
    </svg>
  );
}

// The 1922 × 818 print meets the water at y=588. The cliff has a hard
// silhouette against the sky, but the surf fades beyond the last breakers.
const cliffScale = `scale(${1 / 1922} ${1 / 588})`;
const surfScale = `scale(${1 / 1922} ${1 / 230})`;

export function Harbor({ scene, visited }) {
  return (
    <div className="harbor" aria-hidden="true">
      <svg className="coast-mask" width="0" height="0">
        <defs>
          <clipPath id="headland-outline" clipPathUnits="objectBoundingBox">
            <path transform={cliffScale} d="
              M0 0H126L112 73Q75 104 103 109L120 115L140 136L144 147L165 157L176 184L180 194
              Q197 202 207 244L208 253L223 260L222 222L226 219L226 214L239 214L239 169L249 164
              L238 149L246 147Q245 137 251 128L252 134Q253 123 264 114Q260 125 267 124
              C260 113 277 112 281 99Q284 105 278 113Q273 119 282 120L278 132L283 129
              Q283 136 275 141L280 141L273 148L284 149L278 162L284 168L283 181L280 184L281 213L290 214
              L296 212L299 229L297 284L309 284L315 273L323 281L319 285L326 291L323 304L324 355
              L335 354L346 348L350 363L354 367L351 381L357 446Q368 439 378 449L386 448L392 458
              Q404 455 419 482L427 420L434 439L433 459L442 494L449 471L454 452L463 481L463 532
              Q476 517 491 533L505 555Q518 556 519 588L523 594H0Z" />
          </clipPath>
          <filter id="surf-feather" x="-20%" y="-30%" width="140%" height="160%">
            <feGaussianBlur stdDeviation="13 8" />
          </filter>
          <mask id="headland-surf" maskContentUnits="objectBoundingBox">
            <g transform={surfScale}>
              <path fill="white" filter="url(#surf-feather)" d="
                M-80 -48H510L578 20Q660 26 641 48L592 75
                Q665 119 600 134Q534 156 431 168Q294 228 110 206L-80 194Z" />
            </g>
          </mask>
          {/* The narrow layout places the fleet below the demo. End the
              smaller headland with ripples cut into the same printed sea. */}
          <mask id="headland-ripples" maskContentUnits="objectBoundingBox">
            <g transform={surfScale} fill="white">
              <path d="M0 -6H519L525 6Q551 3 555 12L594 16L536 21L540 32
                Q628 25 641 40Q625 49 566 48L602 58L548 68L544 88Q588 82 627 113
                Q607 126 553 130L570 135L468 152Q420 153 397 167L334 170
                Q300 175 335 184Q369 195 241 202Q138 207 0 190Z" />
              <path fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" d="
                M560 72q36-3 59-13m-15 11 40-3m-82 14 22-1
                M526 147q68-6 104-23m-29 20 31-6m-186 26 69-7
                M330 177q67 4 112-8m-55 16 83-6m-164 23 47-5
                M0 201q138 21 270 9m39-1 53-5M86 220q44 6 121 2" />
            </g>
          </mask>
        </defs>
      </svg>
      <div className="harbor-islands" />
      <div className="harbor-village" />
      <svg viewBox="0 0 120 46" className="harbor-gulls" fill="currentColor">
        <path d="M4 24q10-2 16 3 6-5 16-5-10 2-16 9-7-6-16-7ZM43 12q12-2 20 4 8-6 21-6-12 3-21 11-9-8-20-9ZM91 30q7 0 11 3 5-4 11-3-7 1-11 6-5-5-11-6Z" />
      </svg>
      <div className="channel">
        <Water scene={scene} location="pharos" />
        <div className="harbor-fleet" style={{ "--visited": visited }}>
          {[0, 1, 2].map(i => <Trireme key={i} index={i} insignia />)}
        </div>
      </div>
    </div>
  );
}
