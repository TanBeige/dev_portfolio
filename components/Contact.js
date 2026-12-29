import { useEffect, useState } from "react";
import { resumePdf } from "../lib/resume";
import { inbox } from "./ContactForm";
import { CopyHighlights, useShortlist } from "./Shortlist";
import Seascape from "./Seascape";
import { FiArrowUp, FiArrowUpRight, FiCheck, FiClock, FiDownload, FiX, FiMail, FiSend } from "react-icons/fi";
import { FaLinkedin } from "react-icons/fa";

const contactOptions = [
  {
    title: "Email",
    description: "Write to me directly about a project or a role.",
    actionLabel: "Email Tan",
    href: `mailto:${inbox}`,
    icon: FiMail,
  },
  {
    title: "LinkedIn",
    description: "Connect with me about collaborations or speaking.",
    actionLabel: "Message on LinkedIn",
    href: "https://www.linkedin.com/in/tanarin12",
    icon: FaLinkedin,
  }
];

const trustedBy = [
  "DeepVest",
  "Kora Labs",
  "GRIFFIN Solutions",
];

export default function Contact({ scene, onContact, onDownload }) {
  const { saved, toggle } = useShortlist();
  const [signal, setSignal] = useState(0);
  useEffect(() => {
    if (!signal) return;
    const timer = setTimeout(() => setSignal(0), 5500);
    return () => clearTimeout(timer);
  }, [signal]);

  return (
    <footer id="contact" aria-labelledby="contact-heading">
      <div className="wrap">
        <div className="contact-content">
          <div className="section-intro">
            <h2 id="contact-heading">What are you trying to solve?</h2>
            <p>
              Tell me who it’s for, how they handle it today, and where they get stuck. I’m happy to talk through a rough idea or a product that’s already in people’s hands.
            </p>
            <div className="reply-time"><FiClock /> I’ll reply within one business day</div>
          </div>
          <div className="contact-options">
            <div className="contact-actions">
              <a href={resumePdf} download onClick={() => { onDownload(); setSignal(value => value + 1); }}
                aria-label="Download resume" data-started={signal > 0}>
                {signal > 0 ? <>Download started <FiCheck /></> : <>Download resume <FiDownload /></>}
              </a>
              <span className="sr-only" role="status">{signal > 0 && "Resume download started"}</span>
              <button type="button" aria-haspopup="dialog" onClick={onContact}>Contact Tan <FiSend /></button>
            </div>
            {saved.length > 0 && (
              <div className="saved-work" role="group" aria-label="Saved work">
                <span>Saved</span>
                {saved.map(name => (
                  <button type="button" key={name} aria-label={`Remove ${name}`} onClick={() => toggle(name)}>
                    {name} <FiX aria-hidden="true" />
                  </button>
                ))}
                <CopyHighlights />
              </div>
            )}
            {contactOptions.map(({ title, description, actionLabel, href, icon: Icon }) => (
              <div key={title}>
                <h3><Icon /> {title}</h3>
                <p>{description}</p>
                <a href={href} className="text-link" target={href.startsWith("https:") ? "_blank" : undefined} rel="noreferrer">
                  {actionLabel} <FiArrowUpRight />
                </a>
              </div>
            ))}
          </div>
        </div>
        <div className="contact-base">
          <p className="label">Teams I’ve worked with</p>
          <ul className="inline-list">
            {trustedBy.map((name) => <li key={name}>{name}</li>)}
          </ul>
          <a href="#top" className="back-to-top" aria-label="Back to top"><FiArrowUp /></a>
        </div>
      </div>
      <Seascape scene={scene} dusk signal={signal} />
    </footer>
  );
}
