export const SEAT_HOLD_DURATION_MS = 5 * 60 * 1000;

export interface SeatAssignments {
  outbound: string[];
  inbound?: string[];
}

export interface SeatStatus {
  seat: string;
  status: "available" | "held" | "booked";
  heldByYou: boolean;
}

interface SeatHold {
  sessionId: string;
  expiresAt: number;
}

const holds = new Map<string, Map<string, SeatHold>>();
const bookedSeats = new Map<string, Set<string>>();
const seatIds = Array.from({ length: 30 }, (_, row) =>
  Array.from({ length: 6 }, (_, column) => `${row + 1}${String.fromCharCode(65 + column)}`)
).flat();

export function isValidSeatId(seat: unknown): seat is string {
  return typeof seat === "string" && /^(?:[1-9]|[12]\d|30)[A-F]$/.test(seat);
}

export function isValidSeatSessionId(sessionId: unknown): sessionId is string {
  return (
    typeof sessionId === "string" &&
    sessionId.length >= 8 &&
    sessionId.length <= 128 &&
    /^[\w-]+$/.test(sessionId)
  );
}

function activeHolds(flightId: string, now: number): Map<string, SeatHold> {
  const flightHolds = holds.get(flightId);
  if (!flightHolds) return new Map();
  for (const [seat, hold] of flightHolds) {
    if (hold.expiresAt <= now) flightHolds.delete(seat);
  }
  if (flightHolds.size === 0) holds.delete(flightId);
  return flightHolds;
}

export function getSeatMap(
  flightId: string,
  sessionId: string,
  now = Date.now()
): { seats: SeatStatus[]; expiresAt: number | null } {
  const flightHolds = activeHolds(flightId, now);
  const booked = bookedSeats.get(flightId);
  const ownedExpiry = [...flightHolds.values()]
    .filter((hold) => hold.sessionId === sessionId)
    .reduce<number | null>(
      (latest, hold) =>
        latest === null ? hold.expiresAt : Math.min(latest, hold.expiresAt),
      null
    );

  return {
    seats: seatIds.map((seat) => {
      const hold = flightHolds.get(seat);
      const isBooked = booked?.has(seat) ?? false;
      return {
        seat,
        status: isBooked ? "booked" : hold ? "held" : "available",
        heldByYou: hold?.sessionId === sessionId,
      };
    }),
    expiresAt: ownedExpiry,
  };
}

export function replaceSeatHolds(
  flightId: string,
  sessionId: string,
  seats: string[],
  now = Date.now()
):
  | { ok: true; expiresAt: number | null }
  | { ok: false; conflictSeats: string[] } {
  const flightHolds = activeHolds(flightId, now);
  const booked = bookedSeats.get(flightId);
  const conflictSeats = seats.filter(
    (seat) =>
      booked?.has(seat) ||
      (flightHolds.has(seat) && flightHolds.get(seat)?.sessionId !== sessionId)
  );
  if (conflictSeats.length > 0) return { ok: false, conflictSeats };

  for (const [seat, hold] of flightHolds) {
    if (hold.sessionId === sessionId) flightHolds.delete(seat);
  }

  if (seats.length === 0) {
    if (flightHolds.size === 0) holds.delete(flightId);
    return { ok: true, expiresAt: null };
  }

  const expiresAt = now + SEAT_HOLD_DURATION_MS;
  for (const seat of seats) {
    flightHolds.set(seat, { sessionId, expiresAt });
  }
  holds.set(flightId, flightHolds);
  return { ok: true, expiresAt };
}

export function releaseSeatHolds(sessionId: string): void {
  for (const [flightId, flightHolds] of holds) {
    for (const [seat, hold] of flightHolds) {
      if (hold.sessionId === sessionId) flightHolds.delete(seat);
    }
    if (flightHolds.size === 0) holds.delete(flightId);
  }
}

export function confirmSeatAssignments(
  sessionId: string,
  outboundId: string,
  inboundId: string | null,
  assignments: SeatAssignments,
  passengers: number,
  now = Date.now()
): { ok: true } | { ok: false; error: string } {
  if (
    assignments.outbound.length !== passengers ||
    (inboundId && assignments.inbound?.length !== passengers) ||
    (!inboundId && assignments.inbound?.length)
  ) {
    return { ok: false, error: "Select one seat per traveler for each flight." };
  }

  const flightAssignments = [
    [outboundId, assignments.outbound] as const,
    ...(inboundId ? [[inboundId, assignments.inbound!] as const] : []),
  ];

  for (const [flightId, seats] of flightAssignments) {
    if (new Set(seats).size !== seats.length || !seats.every(isValidSeatId)) {
      return { ok: false, error: "The seat selection is invalid." };
    }
    const flightHolds = activeHolds(flightId, now);
    const booked = bookedSeats.get(flightId);
    if (
      seats.some(
        (seat) =>
          booked?.has(seat) || flightHolds.get(seat)?.sessionId !== sessionId
      )
    ) {
      return {
        ok: false,
        error: "A seat hold expired or is no longer available. Please choose seats again.",
      };
    }
  }

  for (const [flightId, seats] of flightAssignments) {
    const booked = bookedSeats.get(flightId) ?? new Set<string>();
    for (const seat of seats) booked.add(seat);
    bookedSeats.set(flightId, booked);
  }
  releaseSeatHolds(sessionId);
  return { ok: true };
}
