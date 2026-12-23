import { boroughs, plotsPerBorough } from "../../economy/metropolis";
import { worldPosition } from "../../economy/world";

export function lotNumber(i: number) {
  if (i < boroughs.length * plotsPerBorough) return (i % plotsPerBorough) + 1;
  const { x, y } = worldPosition(i);
  return x + ", " + y;
}
