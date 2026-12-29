import { useEffect, useRef, useState } from "react";
import { FiVideo, FiCompass, FiMaximize, FiMinus, FiPlus } from "react-icons/fi";
import { mount } from "../lib/field/runtime";

export default function Battlefield({ game, display, cinematic, message, phase }) {
  const canvas = useRef(null);
  const overlay = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    mount(canvas.current, overlay.current, game, controller.signal).catch((error) => {
      if (!controller.signal.aborted) {
        console.error(error);
        setFailed(true);
      }
    });
    return () => controller.abort();
  }, [game]);
  return (
    <div className="arena">
      <canvas
        className="arena-world"
        ref={canvas}
        tabIndex={0}
        aria-label="Battlefield. Drag to select blue units. Tap or right-click a destination or an enemy. Middle drag to pan, right drag to orbit. Press question mark for the field guide."
      />
      <canvas className="arena-guides" ref={overlay} aria-hidden="true" />
      {!display && (
        <div className="arena-loading">
          {failed ? (
            <button onClick={() => window.location.reload()}>Reload battlefield</button>
          ) : (
            "Assembling armies…"
          )}
        </div>
      )}
      <div className="arena-notice" role="status">
        {message}
      </div>
      <div className="arena-camera" role="group" aria-label="Camera">
        {display === "3D" && (
          <button
            type="button"
            aria-label="Follow unit"
            title="Follow unit (C)"
            aria-pressed={cinematic}
            onClick={() => game.camera?.("follow")}
          >
            <FiVideo />
          </button>
        )}
        {[
          ["closer", "Zoom in", FiPlus],
          ["wider", "Zoom out", FiMinus],
          ["turn", "Rotate view", FiCompass],
          ["home", "Fit armies", FiMaximize],
        ].map(([id, name, Icon]) => (
          <button key={id} type="button" aria-label={name} title={name} onClick={() => game.camera?.(id)}>
            <Icon />
          </button>
        ))}
      </div>
      <span className="arena-corner">{display !== "3D" ? display : phase}</span>
    </div>
  );
}
