import { useId, useState } from "react";
import { FiArrowUpRight, FiDownload, FiRepeat } from "react-icons/fi";

// The fictional account in the examples matches the downloadable report.
// Balances in thousands, with four intervals per month.
const balances = [800, 804, 803, 809, 807, 811, 810, 816, 815, 808, 812, 806, 810,
  818, 816, 824, 823, 828, 824, 831, 829, 834, 838, 835, 842];
const opening = balances[0] * 1000;
const months = ["Jan 1", "Jan 31", "Feb 28", "Mar 31", "Apr 30", "May 31", "Jun 30"].map((date, i) => {
  const index = i * 4;
  const value = balances[index] * 1000;
  const deposits = i * 2000;
  return { label: i ? date.slice(0, 3) : "Start", date, index, value, deposits, growth: value - opening - deposits };
});
const latest = months.at(-1);
const allocation = [
  { name: "Stocks", share: 60, color: "var(--stocks)" },
  { name: "Bonds", share: 30, color: "var(--bonds)" },
  { name: "Cash", share: 10, color: "var(--cash)" },
];
const dollars = n => "$" + n.toLocaleString("en-US");
const chartX = index => 5 + 350 * index / (balances.length - 1);
const chartY = index => 96 - (balances[index] - opening / 1000) * 2;
const line = balances.map((_, i) => `${i ? "L" : "M"}${chartX(i)} ${chartY(i)}`).join("");

function Trend({ index = latest.index }) {
  const fill = useId();
  const x = chartX(index);
  const y = chartY(index);
  return (
    <svg className="balance-plot" viewBox="0 0 360 104" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".32" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M5 16H355M5 43H355M5 70H355M5 97H355" stroke="currentColor" strokeDasharray="2 5" opacity=".25" />
      <path d={line + "V104H5Z"} fill={`url(#${fill})`} />
      <path d={line} stroke="currentColor" strokeWidth="2.6" className="trend-line" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${x} ${y}V100`} stroke="currentColor" strokeDasharray="3 3" opacity=".65" />
      <circle cx={x} cy={y} r="9" fill="currentColor" opacity=".23" />
      <circle cx={x} cy={y} r="4.5" fill="currentColor" stroke="var(--plot-edge)" strokeWidth="1.5" />
    </svg>
  );
}

function Balance() {
  const [month, setMonth] = useState(months.length - 1);
  const [hovered, setHovered] = useState(null);
  const active = hovered ?? month;
  const { date, index, value, growth, deposits } = months[active];

  function inspect(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = ((event.clientX - box.left) / box.width * 360 - chartX(0)) / (chartX(latest.index) - chartX(0));
    const item = Math.round(Math.max(0, Math.min(1, fraction)) * (months.length - 1));
    if (event.type === "pointerdown" || event.pointerType === "touch") setMonth(item);
    else setHovered(item);
  }

  function navigate(event) {
    const keys = { Home: 0, End: months.length - 1, ArrowLeft: active - 1, ArrowDown: active - 1,
      ArrowRight: active + 1, ArrowUp: active + 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    setHovered(null);
    setMonth(Math.max(0, Math.min(months.length - 1, keys[event.key])));
  }

  return (
    <>
      <div className="portfolio-balance">
        <strong>{dollars(value)}</strong>
        {index > 0 && <span><FiArrowUpRight aria-hidden="true" />{dollars(value - opening)}</span>}
        <span>{date}</span>
      </div>
      <div className="balance-chart" role="slider" tabIndex={0} aria-label="Portfolio balance by month"
        aria-valuemin={1} aria-valuemax={months.length} aria-valuenow={active + 1}
        aria-valuetext={`${date}, ${dollars(value)}, including ${dollars(deposits)} in deposits and ${dollars(growth)} in gains`}
        onPointerDown={inspect} onPointerMove={inspect} onPointerLeave={() => setHovered(null)}
        onPointerCancel={() => setHovered(null)} onKeyDown={navigate}>
        <Trend index={index} />
        <div className="chart-months">
          {months.map(({ label }, i) => <span key={label} data-active={active === i}>{label}</span>)}
        </div>
      </div>
      <p className="portfolio-answer">{index === 0 ? "Opening balance" :
        <>{dollars(growth)} in gains · {dollars(deposits)} in deposits</>}</p>
    </>
  );
}

function Allocation() {
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState(null);
  const [focused, setFocused] = useState(null);
  const preview = hovered ?? focused;
  const active = preview ?? selected;
  const current = allocation[active];

  function interactions(index) {
    return {
      "data-active": index === active,
      onPointerEnter: event => { if (event.pointerType !== "touch") setHovered(index); },
      onPointerLeave: () => setHovered(null),
      onPointerCancel: () => setHovered(null),
      onClick: () => setSelected(index),
    };
  }

  return (
    <div className="allocation" data-previewing={preview !== null}>
      {preview !== null && (
        <div className="allocation-tooltip" role="tooltip" aria-hidden="true">
          <i style={{ backgroundColor: current.color }} />
          {current.name} <strong>{current.share}%</strong>
        </div>
      )}
      <svg className="allocation-ring" viewBox="0 0 120 120" aria-hidden="true">
        {allocation.map(({ name, share, color }, index) => {
          const start = allocation.slice(0, index).reduce((sum, item) => sum + item.share, 0);
          return (
            <circle key={name} cx="60" cy="60" r="45" fill="none" stroke={color}
              pathLength="100" strokeDasharray={`${share - 0.65} 100`} strokeDashoffset={-start}
              strokeWidth={index === active ? 25 : 18} transform="rotate(-90 60 60)"
              {...interactions(index)} />
          );
        })}
        <g fill="currentColor" textAnchor="middle">
          <text x="60" y="61" fontWeight="600" fontSize="18">{current.share}%</text>
          <text x="60" y="75" fontSize="10">{current.name}</text>
        </g>
      </svg>
      <div className="allocation-key">
        {allocation.map(({ name, share, color }, index) => (
          <button type="button" key={name} aria-pressed={index === selected} {...interactions(index)}
            onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setFocused(index); }}
            onBlur={() => setFocused(null)}
            onKeyDown={event => { if (event.key === "Escape") setFocused(null); }}>
            <i style={{ backgroundColor: color }} />{name} <span className="sr-only">{share}%</span><strong>{dollars(latest.value * share / 100)}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

export function FinancialChat() {
  const [balance, setBalance] = useState(false);
  return (
    <>
      <div>
        <h4>Interactive charts in chat</h4>
        <p>I built the chat interface and a library of custom charts. Advisors can explore the AI’s financial analysis and ask follow-ups in the same thread.</p>
      </div>
      <div className="work-example">
        <div className="example-controls">
          Sample portfolio
          <button type="button" onClick={() => setBalance(!balance)}>
            <FiRepeat aria-hidden="true" /> {balance ? "Show allocation" : "Show balance"}
          </button>
        </div>
        <div className="chart-examples">
          <div aria-hidden={balance}><Allocation /></div>
          <div aria-hidden={!balance}><Balance /></div>
        </div>
      </div>
    </>
  );
}

export function ClientReport() {
  return (
    <>
      <div>
        <h4>Client-ready reports</h4>
        <p>I proposed and led development of a tool that turns detailed portfolio analysis into reports with clear takeaways and each firm’s branding.</p>
      </div>
      <dl className="report-results">
        <div>
          <dt>Report prep per prospect, down from weeks</dt>
          <dd>~30 min</dd>
        </div>
        <div>
          <dt><abbr title="Assets under management">AUM</abbr> growth at some firms</dt>
          <dd>&gt;20%</dd>
        </div>
      </dl>
      <a className="report-download" href="/assets/DeepVest-sample-review.pdf" download>
        <span className="report-thumbnail" aria-hidden="true"><Trend /></span>
        <span>Midyear portfolio review<strong><FiDownload aria-hidden="true" /> Download sample PDF</strong></span>
      </a>
    </>
  );
}

export function AdvisorWork() {
  const [alternate, setAlternate] = useState(false);
  return (
    <>
      <div>
        <h4>Forward-deployed engineering</h4>
        <p>I worked directly with clients to learn what they still had to do after the AI answered. I built tools that automate those steps for advisors across firms.</p>
      </div>
      <div className="work-example">
        <div className="example-controls">
          Sample branding
          <button type="button" onClick={() => setAlternate(!alternate)}>
            <FiRepeat aria-hidden="true" /> Switch firm
          </button>
        </div>
        <div className="report-page" data-alternate={alternate}>
          <div className="report-heading">
            <strong aria-live="polite">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                {alternate
                  ? <path d="M12 0 24 7H0ZM2 9H22V11H2ZM4 13H7V19H4ZM10.5 13H13.5V19H10.5ZM17 13H20V19H17ZM1 21H23V24H1Z" />
                  : <path d="M0 7Q6 1 12 5T24 3V7Q18 13 12 9T0 11ZM0 15Q6 9 12 13T24 11V15Q18 21 12 17T0 19Z" />}
              </svg>
              {alternate ? "Doric Capital" : "Aegean Wealth"}
            </strong>
            Portfolio review
          </div>
          <div className="report-body">
            <div>June 30 balance<strong>{dollars(latest.value)}</strong></div>
            <Trend />
          </div>
          <p>Investments earned {dollars(latest.growth)} and you deposited {dollars(latest.deposits)}.</p>
        </div>
      </div>
    </>
  );
}

export function Phone() {
  const [mix, setMix] = useState(false);
  return (
    <div className="phone-preview">
      <div className="phone-screen" aria-hidden="true">
        <div className="phone-brand">DeepVest</div>
        <span>Portfolio value</span>
        <strong>{dollars(latest.value)}</strong>
        {mix ? allocation.map(({ name, share, color }) => (
          <div className="phone-share" key={name}>
            {name} <b>{share}%</b>
            <i style={{ background: color, width: share + "%" }} />
          </div>
        )) : (
          <>
            <Trend />
            <div className="phone-return">+{dollars(latest.value - opening)} <span>6 months</span></div>
          </>
        )}
      </div>
      <div>
        <h4>DeepVest for iOS</h4>
        <p>I designed and built DeepVest’s native iPhone app from scratch in Swift. It’s now in TestFlight.</p>
        <button type="button" onClick={() => setMix(!mix)}><FiRepeat aria-hidden="true" /> {mix ? "Show balance" : "Show allocation"}</button>
        <span className="sr-only" role="status">{mix ? allocation.map(a => a.name + " " + a.share + "%").join(", ") : "Portfolio value " + dollars(latest.value)}</span>
      </div>
    </div>
  );
}
