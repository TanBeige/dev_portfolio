import { createContext, useContext, useState } from "react";
import { FiBookmark, FiCheck, FiCopy } from "react-icons/fi";
import { catalog } from "../lib/catalog";

const Shortlist = createContext(null);

export function ShortlistProvider({ children }) {
  const [saved, setSaved] = useState([]);

  function toggle(name) {
    setSaved(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name]);
  }

  return <Shortlist.Provider value={{ saved, toggle }}>{children}</Shortlist.Provider>;
}

export function useShortlist() {
  return useContext(Shortlist);
}

export function SaveWork({ entry }) {
  const { saved, toggle } = useShortlist();
  const { name } = entry;
  const selected = saved.includes(name);
  return (
    <button type="button" className="save-work" aria-pressed={selected} onClick={() => toggle(name)}
      aria-label={`${selected ? "Saved" : "Save"} ${name}`}
      title={selected ? "Remove from saved work" : "Save to discuss with Tan"}>
      <FiBookmark aria-hidden="true" /> {selected ? "Saved" : "Save"}
    </button>
  );
}

export function CopyHighlights() {
  const { saved } = useShortlist();
  const [lastCopy, setLastCopy] = useState(null);
  const status = lastCopy?.saved === saved ? lastCopy.status : "idle";
  const text = [
    "Tan Arin — Product engineer & founder",
    ...saved.map(name => {
      const entry = catalog.find(item => item.name === name);
      return [`${entry.name} — ${entry.role}`, entry.impact[0], entry.link].join("\n");
    }),
    "https://tanarin.dev",
  ].join("\n\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setLastCopy({ saved, status: "copied" });
    } catch {
      setLastCopy({ saved, status: "manual" });
    }
  }

  return (
    <>
      <button type="button" className="copy-highlights" onClick={copy}>
        {status === "copied" ? <><FiCheck /> Copied</> : <><FiCopy /> Copy highlights</>}
      </button>
      <span className="sr-only" role="status">{status === "copied" && "Highlights copied"}</span>
      {status === "manual" && (
        <textarea aria-label="Highlights to copy" readOnly value={text} rows={5}
          onFocus={event => event.currentTarget.select()} />
      )}
    </>
  );
}
