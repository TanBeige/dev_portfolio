import { FiPlus } from "react-icons/fi";

// The shield emblem also serves as a small typographic ornament.
export function Sun({ className }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={className} fill="currentColor">
      <circle cx="50" cy="50" r="10" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 45} 50 50)`} d="M50 1 56 35 50 37 44 35Z" />
      ))}
    </svg>
  );
}

export function Waveform() {
  return (
    <svg aria-hidden="true" className="waveform" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
      {[5, 13, 20, 10, 16, 5].map((h, i) => (
        <path key={i} d={`M${2 + i * 4} ${12 - h / 2}v${h}`} />
      ))}
    </svg>
  );
}

export function More({ label, children, onToggle }) {
  return (
    <details className="more" onToggle={onToggle}>
      <summary><FiPlus aria-hidden="true" />{label}</summary>
      <div>{children}</div>
    </details>
  );
}
