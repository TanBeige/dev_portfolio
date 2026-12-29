// Each canvas is anchored to its own part of the page. A swimmer's y is a
// fraction of that water, independent of the height of any preceding story.
// Speed and length are CSS pixels at 1440px. Negative speeds head left.
export const waters = {
  ruins: [
    { species: "phantom", x: .65, y: .45, speed: -26, length: 96, phase: 2.3, opacity: .60 },
    { species: "phantom", x: .30, y: .75, speed: 18, length: 62, phase: 5.2, opacity: .43 },
  ],
  temple: [
    { species: "squid", x: .29, y: .15, speed: 34, length: 146, phase: 2.3, opacity: .78 },
    { species: "ketos", x: .55, y: .50, speed: -26, length: 376, phase: -.42, opacity: .95 },
    { species: "viperfish", x: .63, y: .84, speed: -62, length: 72, phase: 3, opacity: .45 },
  ],
  experience: [
    { species: "sixgill", x: .42, y: .52, speed: 33, length: 160, phase: .6, opacity: .52 },
  ],
  timeline: [
    { species: "gulper", x: .72, y: .48, speed: 37, length: 131, phase: 4, opacity: .54 },
  ],
  wreck: [
    { species: "anglerfish", x: .58, y: .34, speed: -30, length: 70, phase: .7, opacity: .64 },
  ],
};

// The thrust peaks with a contraction of the mantle or bell. The shark
// barely varies its speed, while the viperfish darts between long glides.
const motion = {
  sixgill:    { rate: 1.5, thrust: .09, lift: .08, maxLength: 1.25 },
  squid:      { rate: 1.23, thrust: .51, lift: .04, maxLength: .56 },
  ketos:      { rate: .83, thrust: .12, lift: .025, maxLength: 1.32 },
  gulper:     { rate: 2.3, thrust: .18, lift: .062, maxLength: 1.45 },
  phantom:    { rate: 1.58, thrust: .36, lift: .065, maxLength: .55 },
  viperfish:  { rate: 1.95, thrust: .55, lift: .04 },
  anglerfish: { rate: 1.15, thrust: .21, lift: .055, maxLength: .37 },
};

export function swim(animal, time, width, height) {
  const { species, phase, speed } = animal;
  const { rate, thrust, lift, maxLength = 1.6 } = motion[species];
  const size = Math.max(.51, Math.min(1.3, width / 1440));
  // Leave open water around the long tail on phones and room for its
  // full upstroke on wide, shallow stretches of the temple road.
  const length = Math.min(animal.length * size, height * maxLength, width * .37);
  const margin = length * .70;
  const route = width + 2 * margin;
  const beat = rate * time + phase;
  // Integrate the changing velocity to keep motion continuous through
  // each stroke, independent of frame rate or the time spent offscreen.
  const burst = thrust / rate * (Math.sin(beat) + .2 * Math.sin(2 * beat));
  const distance = Math.abs(speed) * size * (time + burst);
  const start = (speed > 0 ? animal.x : 1 - animal.x) * width;
  // Change the curve only during the offscreen turn so the next crossing
  // takes a different path without a visible jump in position or pitch.
  const travel = start + margin + distance;
  const progress = (travel % route - margin) / width;
  const wave = 6 * progress + phase + Math.floor(travel / route) * 2.4;
  const amplitude = Math.min(height * lift, width * .045);
  const y = animal.y * height + amplitude * (Math.sin(wave) + .25 * Math.cos(2 * wave));
  const slope = amplitude * (6 * Math.cos(wave) - 3 * Math.sin(2 * wave)) / width;
  return {
    x: width * (speed > 0 ? progress : 1 - progress),
    y, beat,
    // Let the giant recede as it descends into the far side of the trench.
    length: species === "squid" ? length * (1.02 - .16 * progress) : length,
    pitch: Math.atan(slope) + .036 * Math.sin(beat),
  };
}
