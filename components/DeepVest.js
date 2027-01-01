import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight, FiFileText, FiMessageCircle, FiUsers, FiSmartphone } from "react-icons/fi";
import { deepVestDeployment, workExperience } from "../lib/catalog";
import { SaveWork } from "./Shortlist";
import DeepVestHighlights from "./DeepVestHighlights";
import { BeaconDial, Harbor } from "./Harbor";
import { ClientReport, FinancialChat, AdvisorWork, Phone } from "./PortfolioPreview";

const deepVest = workExperience[0];
const [[assets, assetsLabel]] = deepVest.results;
const contributions = [
  { name: "Reports", Icon: FiFileText, View: ClientReport, instruction: "Show me the reporting tool." },
  { name: "Chat", Icon: FiMessageCircle, View: FinancialChat, instruction: "Explore the charts in chat." },
  { name: "Advisors", Icon: FiUsers, View: AdvisorWork, instruction: "How did Tan work with advisors?" },
  { name: "iPhone", Icon: FiSmartphone, View: Phone, instruction: "Show me the iPhone app." },
];

function nextView(history) {
  return contributions.findIndex((_, index) => !history.includes(index));
}

export function deepVestCue(history) {
  const next = contributions[nextView(history)];
  const destination = next || contributions[(history.at(-1) + 1) % contributions.length];
  return {
    entry: deepVest,
    completed: !next,
    instruction: next?.instruction,
    target: next && `[data-view-name="${next.name}"]`,
    alternatives: [
      { instruction: "Choose a view with the beacon.", target: ".beacon-button", highlight: `.beacon-button, [data-view-name='${destination.name}']` },
      { instruction: "Save DeepVest for our call.", target: "#deepvest .save-work" },
    ],
  };
}

export default function DeepVest({ scene, shoreRef, history, onSend }) {
  const selected = history.at(-1);
  const next = nextView(history);
  const lamp = useRef(null);
  const beam = useRef(null);
  const controls = useRef(null);
  const work = useRef(null);
  const drag = useRef(null);
  const [preview, setPreview] = useState(null);
  const target = preview ?? selected;

  useEffect(() => {
    const source = lamp.current;
    const switcher = controls.current;
    const light = beam.current;
    let frame;
    function aim() {
      const from = source.getBoundingClientRect();
      const to = switcher.children[target].getBoundingClientRect();
      const dx = to.left + to.width / 2 - from.left - from.width / 2;
      const dy = to.top + to.height / 2 - from.top - from.height / 2;
      light.style.width = `${Math.hypot(dx, dy)}px`;
      light.style.transform = `translateY(-50%) rotate(${Math.atan2(dy, dx)}rad)`;
    }
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(aim);
    });
    observer.observe(switcher);
    observer.observe(source.closest("section"));
    observer.observe(source.parentElement);
    aim();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [target]);

  function send(index) {
    if (index !== selected) onSend(index);
    work.current.scrollIntoView({ block: "nearest", behavior: scene.paused ? "instant" : "smooth" });
  }

  function navigate(event) {
    const count = contributions.length;
    const keys = { ArrowLeft: (selected + count - 1) % count, ArrowRight: (selected + 1) % count, Home: 0, End: count - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    const index = keys[event.key];
    controls.current.children[index].focus({ preventScroll: true });
    send(index);
  }

  function grab(event) {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    // The page can scroll between the lighthouse and the tabs on a phone.
    drag.current = {
      x: event.pageX, y: event.pageY,
      centers: Array.from(controls.current.children, button => {
        const box = button.getBoundingClientRect();
        return { x: window.scrollX + box.left + box.width / 2, y: window.scrollY + box.top + box.height / 2 };
      }),
    };
  }

  function steer(event) {
    const gesture = drag.current;
    if (!gesture || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    if (gesture.index == null && Math.hypot(event.pageX - gesture.x, event.pageY - gesture.y) < 8) return;
    const distances = gesture.centers.map(({ x, y }) => Math.hypot(x - event.pageX, y - event.pageY));
    gesture.index = distances.indexOf(Math.min(...distances));
    setPreview(gesture.index);
  }

  function release() {
    drag.current = null;
    setPreview(null);
  }

  return (
    <section className="impact feature" id="deepvest" data-light={scene.light} aria-labelledby="deepvest-heading">
      <span className="legacy-anchor" id="impact" />
      <Harbor scene={scene} visited={history.length - 1} />
      <div className="wrap">
        <div className="impact-intro">
          <div className="feature-heading">
            <div className="byline"><strong>{deepVest.role}</strong> <span>AI wealth management</span></div>
            <h2 id="deepvest-heading">{deepVestDeployment.title}.</h2>
          </div>
          <DeepVestHighlights />
        </div>
        <dl className="feature-numbers deepvest-outcomes">
          <div>
            <dt>{assetsLabel}</dt>
            <dd>{assets}</dd>
          </div>
          <div>
            <dt>Product engineering for web and iOS</dt>
            <dd><span aria-hidden="true">0 → 1</span><span className="sr-only">Zero to one</span></dd>
          </div>
        </dl>
        <div className="deepvest-links">
          <a href={deepVest.link} target="_blank" rel="noreferrer" aria-label="Visit site (DeepVest, opens in a new tab)">
            Visit site <FiArrowUpRight aria-hidden="true" />
          </a>
          <SaveWork entry={deepVest} />
        </div>
        <div className="deepvest-work" ref={work} role="group" aria-label="My work at DeepVest">
          <div className="work-header">
            <h3><span className="deepvest-mark" aria-hidden="true" /> DeepVest AI</h3>
            <span>My contributions</span>
          </div>
          <div className="work-tabs" ref={controls} role="tablist" aria-label="DeepVest contributions" onKeyDown={navigate}>
            {contributions.map(({ name, Icon }, index) => (
              <button type="button" role="tab" key={name} id={`view-${name}`} data-view-name={name}
                data-lit={index === target} tabIndex={selected === index ? 0 : -1} aria-selected={selected === index}
                aria-controls={`work-${name}`} onClick={() => send(index)}
                onPointerEnter={event => { if (event.pointerType === "mouse" && !scene.paused) setPreview(index); }}
                onPointerLeave={() => setPreview(null)}>
                <Icon aria-hidden="true" /> {name}
              </button>
            ))}
          </div>
          <div className="work-panels">
            {contributions.map(({ name, View }, index) => (
              <div key={name} role="tabpanel" id={`work-${name}`} aria-labelledby={`view-${name}`}
                aria-hidden={index !== selected}>
                <View />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="beacon-frame">
        <div className="beacon">
          <div className="headland" aria-hidden="true"><canvas ref={shoreRef} /></div>
          <BeaconDial target={target} />
          <div className="fire" aria-hidden="true" />
          <div className="beam" ref={beam} aria-hidden="true" />
          <button type="button" className="beacon-button" ref={lamp} aria-label="Beacon" title="Click for the next view or drag the light to choose one"
            onClick={event => {
              const aimed = event.detail ? drag.current?.index : null;
              send(aimed ?? (next === -1 ? (selected + 1) % contributions.length : next));
              release();
            }}
            onPointerDown={grab} onPointerMove={steer} onPointerCancel={release} />
        </div>
      </div>
    </section>
  );
}
