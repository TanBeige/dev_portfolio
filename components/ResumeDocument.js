import { useEffect, useState } from "react";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Document, Page, pdfjs } from "react-pdf";
import { resumePdf } from "../lib/resume";

const loading = <p className="reader-message" role="status">Loading resume…</p>;

export default function ResumeDocument({ width, onSize, onError }) {
  const [options, setOptions] = useState(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    // A worker entry lets Next 14 bundle the ES module and serve it locally.
    // Each viewer owns its worker, including cleanup on client-side navigation.
    let port;
    try {
      port = new Worker(
        new URL("../node_modules/pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
        { type: "module" }
      );
    } catch (error) {
      onError();
      return;
    }
    port.onerror = onError;
    const worker = new pdfjs.PDFWorker({ port });
    setOptions({ worker });
    return () => {
      worker.destroy();
      port.terminate();
    };
  }, [onError]);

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

  if (!options) return loading;

  // Limit the canvas area at high zoom levels on high-density mobile screens.
  const density = Math.min(2, 2800 / Math.max(1, width));

  return (
    <Document
      file={resumePdf}
      options={options}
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
