import { useEffect, useRef, useState } from "react";
import { FiCheck, FiSend, FiX } from "react-icons/fi";
import { useShortlist } from "./Shortlist";
import { Sun, Waveform } from "./Ornaments";

export const inbox = "tanarindev@gmail.com";

export default function ContactForm({ intro, draft, onDraft, onClose }) {
  const { saved } = useShortlist();
  const [message, setMessage] = useState(draft || "");
  const [hasEmail, setHasEmail] = useState(false);
  const cue = !message ? (saved.length ? "Draft a note about my shortlist." : "Draft a short intro for Tan.") :
    !hasEmail ? "Check my draft and reply address." : null;
  function write(text) {
    setMessage(text);
    onDraft(text);
  }
  const textarea = useRef(null);
  const dialog = useRef(null);
  const [status, setStatus] = useState("idle");
  const pending = status === "sending";

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  function addTopics() {
    if (message) return;
    const topics = new Intl.ListFormat("en").format(saved);
    write(`Hi Tan, I’d love to discuss your work on ${topics}. `);
    textarea.current.focus({ preventScroll: true });
  }

  async function send(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const message = fields.get("message").trim();
    if (!message) {
      form.elements.message.focus();
      setStatus("empty");
      return;
    }

    setStatus("sending");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: fields.get("name").trim(),
          email: fields.get("email").trim(),
          message,
          _honey: fields.get("_honey"),
          _subject: intro ? "Intro call request from tanarin.dev" : "New message from tanarin.dev",
          _url: "https://www.tanarin.dev/",
        }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (result.message?.includes("needs Activation")) {
        onDraft("");
        setStatus("queued");
        return;
      }
      if (!response.ok || String(result.success) !== "true") throw new Error();
      onDraft("");
      setStatus("sent");
    } catch {
      setStatus("error");
    } finally {
      clearTimeout(timeout);
    }
  }

  return (
    <dialog className="contact-form" ref={dialog} aria-labelledby="note-title" onClose={onClose}
      onClick={event => { if (event.target === dialog.current && !pending) dialog.current.close(); }}>
      <div className="note-paper">
        <div className="note-bar">
          <Sun />
          {cue && !pending && status !== "sent" && status !== "queued" && (
            <div className="note-cue"><Waveform /> Skydive “{cue}”</div>
          )}
          <button type="button" aria-label="Close contact form" onClick={() => dialog.current.close()}><FiX /></button>
        </div>
        {status === "sent" || status === "queued" ? (
          <div role="status">
            <h2 id="note-title">{status === "sent" ? "Message sent" : "Message queued"}</h2>
            {status === "sent" ? <p>Thanks for reaching out. I’ll reply within a business day.</p> :
              <p>Delivery is pending. You can also <a href={`mailto:${inbox}`}>email Tan directly</a>.</p>}
            <button className="action" type="button" onClick={() => dialog.current.close()}>Done <FiCheck /></button>
          </div>
        ) : (
          <form action={`https://formsubmit.co/ajax/${inbox}`} method="post" onSubmit={send} aria-busy={pending}>
            <h2 id="note-title">{intro ? "Request an intro call" : "Contact Tan"}</h2>
            <a className="note-email" href={`mailto:${inbox}`}>{inbox}</a>
            <input type="text" name="_honey" hidden autoComplete="off" tabIndex={-1} />
            <label>
              Name <span>(optional)</span>
              <input autoComplete="name" name="name" maxLength={100} readOnly={pending} />
            </label>
            <label>
              Your email
              <input type="email" name="email" onChange={event => setHasEmail(!!event.target.value)} autoComplete="email" maxLength={254} required readOnly={pending} />
            </label>
            <div className="message-heading">
              <label htmlFor="note-message">Message</label>
              {saved.length > 0 && !message && (
                <button type="button" onClick={addTopics}>Use saved work</button>
              )}
            </div>
            <textarea id="note-message" name="message" ref={textarea} rows={4} required
              maxLength={4000} readOnly={pending} value={message} onChange={event => write(event.target.value)}
              placeholder={intro ? "What would you like to discuss? When works for you?" : "Who needs help, and what are they trying to do?"} />
            {status === "empty" && <p role="alert">Please write a message.</p>}
            {status === "error" && (
              <p role="alert">We couldn’t confirm your message. Try again or <a href={`mailto:${inbox}`}>email Tan directly</a>.</p>
            )}
            <button type="submit" className="action" disabled={pending}>
              {pending ? "Sending…" : "Send message"} <FiSend aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
