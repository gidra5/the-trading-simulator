export const seats = ["red", "blue", "gold", "green"] as const;
export type Seat = (typeof seats)[number];
