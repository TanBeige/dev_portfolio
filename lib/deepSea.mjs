// Starts are fractions of the visible water. Speed and length are in
// CSS pixels at a 1440px viewport. Negative speeds travel towards the left.
// Paint distant silhouettes first so the lit animals can pass in front.
export const trench = [
  { species: "sixgill", x: .81, y: .35, speed: 44, length: 248, phase: .6, opacity: .66 },
  { species: "squid", x: .33, y: .71, speed: 45, length: 222, phase: 2.3, opacity: .94 },
  { species: "gulper", x: .82, y: .76, speed: 49, length: 201, phase: 4, opacity: .92 },
  { species: "phantom", x: .905, y: .55, speed: -34, length: 144, phase: 2.3, opacity: .71 },
  { species: "viperfish", x: .405, y: .21, speed: -81, length: 111, phase: 3, opacity: .68 },
  { species: "anglerfish", x: .695, y: .43, speed: -39, length: 127, phase: .7, opacity: .91 },
];

export const depths = [
  { species: "gulper", x: .42, y: .57, speed: 48, length: 122, phase: 1.7, opacity: .9 },
  { species: "phantom", x: .65, y: .48, speed: -23, length: 93, phase: 2, opacity: .87 },
  { species: "viperfish", x: .53, y: .29, speed: -55, length: 72, phase: 1.2, opacity: .68 },
];

// The thrust peaks with a contraction of the mantle or bell. The shark
// barely varies its speed, while the viperfish darts between long glides.
const motion = {
  sixgill:    { rate: 1.5, thrust: .09, lift: .08 },
  squid:      { rate: 1.23, thrust: .51, lift: .10 },
  gulper:     { rate: 2.3, thrust: .18, lift: .052 },
  phantom:    { rate: 1.58, thrust: .36, lift: .09 },
  viperfish:  { rate: 1.95, thrust: .55, lift: .058 },
  anglerfish: { rate: 1.15, thrust: .21, lift: .06 },
};

export function swim(animal, time, width, height) {
  const { species, phase, speed } = animal;
  const { rate, thrust, lift } = motion[species];
  const size = Math.max(.51, Math.min(1.3, width / 1440));
  const length = Math.min(animal.length * size, height * (species === "phantom" ? .82 : 1.6));
  const margin = length * .70;
  const route = width + 2 * margin;
  const beat = rate * time + phase;
  // Integrate the changing velocity to keep motion continuous through
  // each stroke, independent of frame rate or the time spent offscreen.
  const burst = thrust / rate * (Math.sin(beat) + .2 * Math.sin(2 * beat));
  const distance = Math.abs(speed) * size * (time + burst);
  const start = (speed > 0 ? animal.x : 1 - animal.x) * width;
  const progress = ((start + margin + distance) % route - margin) / width;
  const wave = 6 * progress + phase;
  const amplitude = height * lift;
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
