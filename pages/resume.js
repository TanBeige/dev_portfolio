import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Head from "next/head";
import Link from "next/link";
import { FiArrowUpRight, FiChevronDown, FiChevronRight, FiDownload, FiMaximize, FiMinus, FiPlus } from "react-icons/fi";
import { Sun } from "../components/Ornaments";
import { resumePdf } from "../lib/resume";

const ResumeDocument = dynamic(() => import("../components/ResumeDocument"), {
  ssr: false,
  loading: ({ error }) => error ? <LoadError /> : <p role="status" className="reader-message">Loading resume…</p>,
});

const levels = [25, 33, 50, 67, 75, 90, 100, 110, 125, 150, 175, 200, 250];

function LoadError() {
  return (
    <p role="alert" className="reader-message">
      The preview couldn’t load. <a href={resumePdf}>Open the original PDF</a>
    </p>
  );
}

function FitWidth() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4v16M22 4v16M5 12h14M9 8l-4 4 4 4M15 8l4 4-4 4"/>
    </svg>
  );
}

function ZoomControls({ mode, zoom, onChange }) {
  const smaller = [...levels].reverse().find(level => level < zoom);
  const larger = levels.find(level => level > zoom);

  return (
    <div className="reader-tools" role="group" aria-label="PDF view">
      <button aria-label="Zoom out" title="Zoom out" disabled={!smaller} onClick={() => onChange(smaller)}>
        <FiMinus />
      </button>
      <div className="reader-percent">
        <span aria-hidden="true">{zoom}% <FiChevronDown /></span>
        <select
          aria-label="Zoom level"
          value={mode}
          onChange={event => onChange(Number(event.target.value) || event.target.value)}
        >
          <option value="auto">Automatic</option>
          <option value="width">Fit width</option>
          <option value="page">Fit page</option>
          {levels.map(value => <option key={value} value={value}>{value}%</option>)}
        </select>
      </div>
      <button aria-label="Zoom in" title="Zoom in" disabled={!larger} onClick={() => onChange(larger)}>
        <FiPlus />
      </button>
      <span className="reader-divider" />
      <button aria-label="Fit width" title="Fit width" aria-pressed={mode === "width"} onClick={() => onChange("width")}>
        <FitWidth />
      </button>
      <button aria-label="Fit page" title="Fit page" aria-pressed={mode === "page"} onClick={() => onChange("page")}>
        <FiMaximize />
      </button>
      <span className="sr-only" role="status">Zoom {zoom}%</span>
    </div>
  );
}

function scrollDocument(event, view) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest("select, textarea, input, [contenteditable]")) return;
  const step = Math.round(view.clientHeight * .9);
  switch (event.key) {
    case "PageDown": view.scrollTop += step; break;
    case "PageUp": view.scrollTop -= step; break;
    case "Home": view.scrollTop = 0; break;
    case "End": view.scrollTop = view.scrollHeight; break;
    default: return;
  }
  event.preventDefault();
}

function getWidth(mode, paper, area) {
  if (!paper || !area) return 0;
  if (mode === "width") return area.width;
  if (mode === "page") return Math.min(area.width, area.height * paper.width / paper.height);
  if (mode === "auto") return Math.min(area.width, paper.width * 1.1);
  return paper.width * mode / 100;
}

export default function Resume() {
  const reader = useRef(null);
  const [area, setArea] = useState(null);
  const [paper, setPaper] = useState(null);
  const [mode, setMode] = useState("auto");
  const [failed, setFailed] = useState(false);
  const showError = useCallback(() => setFailed(true), []);
  const width = Math.floor(getWidth(mode, paper, area));
  const zoom = paper ? Math.round(width / paper.width * 100) : 0;

  useEffect(() => {
    const view = reader.current;
    const onKeyDown = event => scrollDocument(event, view);
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setArea({ width, height });
    });
    observer.observe(view);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  function changeZoom(next) {
    const view = reader.current;
    // Preserve the reading position when zooming partway through the sheet.
    const ratio = getWidth(next, paper, area) / width;
    const top = view.scrollTop * ratio;
    const left = view.scrollLeft * ratio;
    setMode(next);
    requestAnimationFrame(() => view.scrollTo({ top, left }));
  }

  return (
    <>
      <Head>
        <title>Resume — Tan Arin</title>
        <meta name="theme-color" content="#faf7ef" />
        <link rel="icon" href="/helmet.svg" type="image/svg+xml" />
      </Head>
      <main className="reader">
        <header className="reader-bar">
          <div className="reader-title">
            <Link href="/" aria-label="Back to portfolio" title="Back to portfolio">
              <Sun /> <span>Portfolio</span>
            </Link>
            <FiChevronRight aria-hidden="true" />
            <h1><span className="sr-only">Tan Arin — </span>Resume</h1>
          </div>
          {width > 0 && !failed && <ZoomControls mode={mode} zoom={zoom} onChange={changeZoom} />}
          <div className="reader-actions">
            <a className="reader-open" href={resumePdf} target="_blank" rel="noreferrer" title="Open original PDF in a new tab" aria-label="Open original PDF in a new tab">
              <span>Open PDF</span> <FiArrowUpRight aria-hidden="true" />
            </a>
            <a className="reader-download" href={resumePdf} download aria-label="Download PDF">
              <FiDownload aria-hidden="true" /> Download
            </a>
          </div>
        </header>
        <div ref={reader} role="region" aria-label="Resume document" tabIndex={0} className="reader-viewport">
          {failed ? <LoadError /> : (
            <ResumeDocument width={width} onSize={setPaper} onError={showError} />
          )}
        </div>
      </main>
    </>
  );
}
