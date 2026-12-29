import { useEffect, useRef, useState } from "react";
import { FiDownload } from "react-icons/fi";
import { clipFormat, recordClip } from "../lib/battleClip";

export default function BattleClip({ game, match }) {
  const [format, setFormat] = useState(null);
  const [status, setStatus] = useState("idle");
  const [url, setUrl] = useState("");
  const controller = useRef(null);
  const extension = format?.startsWith("video/mp4") ? "mp4" : "webm";
  const filename = "Hold-the-Line-" + match.blue + "-" + match.red + "." + extension;

  useEffect(() => {
    setFormat(clipFormat() || null);
    return () => controller.current?.abort();
  }, []);

  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  async function save() {
    setStatus("saving");
    const session = new AbortController();
    controller.current = session;
    try {
      const clip = await recordClip(format, game, session.signal);
      if (!clip || session.signal.aborted) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(clip);
      link.download = filename;
      setUrl(link.href);
      link.click();
    } catch {
      setStatus("failed");
    }
  }

  if (!format || !game.capture) return null;
  if (url)
    return (
      <a download={filename} href={url}>
        <FiDownload /> Save again
      </a>
    );
  return (
    <button type="button" onClick={save} disabled={status === "saving"} aria-live="polite">
      <FiDownload /> {status === "saving" ? "Making clip…" : status === "failed" ? "Retry clip" : "Save clip"}
    </button>
  );
}
