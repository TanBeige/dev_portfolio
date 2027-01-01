import { useState } from "react";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Document, Page, pdfjs } from "react-pdf";
import { resumePdf } from "../lib/resume";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;

const loading = <p className="reader-message" role="status">Loading resume…</p>;

export default function ResumeDocument({ width, onSize, onError }) {
  const [count, setCount] = useState(0);

  async function load(pdf) {
    try {
      const first = await pdf.getPage(1);
      // A PDF point is 1/72 inch. At 100% use the browser's 96 CSS pixels per inch.
      const viewport = first.getViewport({ scale: 96 / 72 });
      onSize({ width: viewport.width, height: viewport.height });
      setCount(pdf.numPages);
    } catch (error) {
      if (!pdf.destroyed) onError();
    }
  }

  // Limit the canvas area at high zoom levels on high-density mobile screens.
  const density = Math.min(2, 2800 / Math.max(1, width));

  return (
    <Document
      suspense={false}
      file={resumePdf}
      className="resume-document"
      onLoadSuccess={load}
      onLoadError={onError}
      onSourceError={onError}
      loading={loading}
      error={null}
      externalLinkTarget="_blank"
      externalLinkRel="noopener noreferrer"
    >
      {width > 0 && Array.from({ length: count }, (_, index) => (
        <Page
          key={index}
          pageNumber={index + 1}
          width={width}
          devicePixelRatio={density}
          loading={null}
          onLoadError={onError}
          onRenderError={onError}
        />
      ))}
    </Document>
  );
}
