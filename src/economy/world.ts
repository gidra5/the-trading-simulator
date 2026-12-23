// The four founding neighborhoods keep their familiar lot numbers. Outside
// them coordinates address the full square directly, without allocating rows.
export const side = 24;
export const worldMin = -499_976;
export const worldMax = 500_023;
const width = worldMax - worldMin + 1;
const block = side * side;
const center = 4 * block;
const central = (x: number, y: number) => x >= 0 && x < 2 * side && y >= 0 && y < 2 * side;

export function worldId(x: number, y: number): number {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < worldMin || x > worldMax || y < worldMin || y > worldMax)
    return -1;
  if (central(x, y)) {
    const quadrant = Number(x >= side) + 2 * Number(y >= side);
    return quadrant * block + (y % side) * side + (x % side);
  }
  return center + (y - worldMin) * width + (x - worldMin);
}

export function worldPosition(i: number) {
  if (i < center) {
    const quadrant = Math.floor(i / block);
    return {
      x: (quadrant % 2) * side + (i % side),
      y: Math.floor(quadrant / 2) * side + Math.floor((i % block) / side),
    };
  }
  const cell = i - center;
  return { x: worldMin + (cell % width), y: worldMin + Math.floor(cell / width) };
}

export function validCell(i: number): boolean {
  if (!Number.isSafeInteger(i) || i < 0 || i >= center + width * width) return false;
  if (i < center) return true;
  const { x, y } = worldPosition(i);
  return !central(x, y);
}

export function worldDistance(a: number, b: number): number {
  const from = worldPosition(a);
  const to = worldPosition(b);
  return Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
}
