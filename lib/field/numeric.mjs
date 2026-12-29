// Native trig can differ in its lowest bits across browsers. Round only the
// function results before they can feed a collision, changing a later order.
// Distances are small and bounded by the playfield.
export const sin = (a) => Math.fround(Math.sin(a));
export const cos = (a) => Math.fround(Math.cos(a));
export const atan2 = (y, x) => Math.fround(Math.atan2(y, x));
export const length2D = (x, z) => Math.sqrt(x * x + z * z);
