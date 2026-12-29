// Starts are fractions of the visible water. Speed and length are in
// CSS pixels at a 1440px viewport. Negative speeds travel towards the left.
export const trench = [
  { squid: true, x: .31, y: .65, speed: 43, length: 222, phase: 2.3 },
  { x: .58, y: .21, speed: -42, length: 51, phase: .7 },
  { x: .82, y: .57, speed: -62, length: 68, phase: 3.5 },
  { x: .17, y: .35, speed: -49, length: 55, phase: 5.2 },
  { x: .68, y: .38, speed: -75, length: 96, phase: 2 },
  { x: .98, y: .79, speed: -81, length: 105, phase: 4 },
];

export const depths = [
  { x: .48, y: .41, speed: -36, length: 40, phase: 4 },
  { x: .72, y: .34, speed: -45, length: 50, phase: .3 },
  { x: .64, y: .6, speed: -57, length: 69, phase: 1.2 },
];

// Integrate each burst of propulsion into the crossing. Velocity always
// stays positive along the route, even as the animal coasts between beats.
export function swim(animal, time, width, height) {
  const { squid, phase, speed } = animal;
  const size = Math.max(.51, Math.min(1.3, width / 1440));
  const length = animal.length * size;
  const margin = length * .68;
  const route = width + 2 * margin;
  const beat = (squid ? 1.23 : 1.74) * time + phase;
  const burst = squid ? .42 * Math.sin(beat) + .085 * Math.sin(2 * beat) : .17 * Math.sin(beat);
  const distance = Math.abs(speed) * size * (time + burst);
  const start = (speed > 0 ? animal.x : 1 - animal.x) * width;
  const progress = ((start + margin + distance) % route - margin) / width;
  const wave = 6 * progress + phase;
  const lift = Math.min(height * .12, length * .32);
  const y = animal.y * height + lift * (Math.sin(wave) + .25 * Math.cos(2 * wave));
  const slope = lift * (6 * Math.cos(wave) - 3 * Math.sin(2 * wave)) / width;
  return {
    x: width * (speed > 0 ? progress : 1 - progress),
    y, beat,
    // Let the giant recede as it descends into the far side of the trench.
    length: squid ? length * (1.02 - .16 * progress) : length,
    pitch: Math.atan(slope) + .036 * Math.sin(beat),
  };
}
