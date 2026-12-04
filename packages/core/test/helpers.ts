// Test helpers: unique ids and local times in the test zone (Europe/Copenhagen, set in package.json).
let n = 0;
export const id = () => `t-${++n}`;

export const local = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
