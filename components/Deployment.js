import UnitMark from "./UnitMark";
import { layouts, slotName, place } from "../lib/field/deployment.mjs";

export default function Deployment({ layout, selected, deploy }) {
  const unit = Math.log2(selected);
  const mounted = unit >= 6;
  const pike = Boolean(layout.pikes & selected);
  return (
    <section className="deployment" aria-label="Customize army">
      <div className="deployment-toolbar">
        <div className="deployment-inventory">
          <b>6 infantry</b> · <b>2 cavalry</b>
        </div>
        {layouts.map((preset) => (
          <button key={preset.name} onClick={() => deploy(preset, preset.name)}>
            {preset.name}
          </button>
        ))}
      </div>
      <div className="deployment-body">
        <div
          className="deployment-grid"
          role="group"
          aria-label="Place selected unit. Occupied positions swap."
        >
          {["Front", "Rear"].map((rank, r) => (
            <div key={rank}>
              <span>{rank}</span>
              {Array.from({ length: 8 }, (_, i) => {
                const slot = r * 8 + i;
                const occupant = layout.slots.indexOf(slot);
                const arm = occupant >= 6 ? "c" : layout.pikes & (1 << occupant) ? "p" : "s";
                const name = slotName(slot);
                const label = occupant < 0 ? "Empty" : "Unit " + (occupant + 1);
                return (
                  <button
                    key={name}
                    aria-label={name}
                    aria-pressed={occupant === unit}
                    aria-describedby={"position-" + name}
                    title={name + " · " + label}
                    onClick={() =>
                      deploy(
                        place(layout, unit, slot),
                        "Unit " +
                          (unit + 1) +
                          " → " +
                          name +
                          (occupant >= 0 && occupant !== unit ? " · Swapped with " + (occupant + 1) : ""),
                      )
                    }
                  >
                    <small>{name}</small>
                    <span id={"position-" + name} hidden>
                      {rank + " · " + label}
                    </span>
                    {occupant >= 0 ? (
                      <b>
                        <UnitMark unit={arm} />
                        {occupant + 1}
                      </b>
                    ) : (
                      <span>+</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="deployment-kit">
          <strong>
            Unit {unit + 1} · {mounted ? "Cavalry" : pike ? "Pikes" : "Swords"}
          </strong>
          <div>
            {mounted ? (
              <span>Mounted · 8 riders</span>
            ) : (
              ["Pikes", "Swords"].map((name, i) => (
                <button
                  key={name}
                  aria-pressed={i === 0 ? pike : !pike}
                  onClick={() =>
                    deploy(
                      { ...layout, pikes: i === 0 ? layout.pikes | selected : layout.pikes & ~selected },
                      "Unit " + (unit + 1) + " · " + name,
                    )
                  }
                >
                  {name}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
