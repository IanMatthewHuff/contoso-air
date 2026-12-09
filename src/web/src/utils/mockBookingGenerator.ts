// Utility functions related to booking lifecycle

export function generateBookingRef(): string {
  // 6-character alphanumeric reference (letters only) e.g. ZXQKJD
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let ref = '';
  for (let i = 0; i < 6; i++) {
    ref += letters[Math.floor(Math.random() * letters.length)];
  }
  return ref;
}

export function hashSeat(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const row = (h % 30) + 1; // 1-30
  const seat = String.fromCharCode(65 + (h % 6)); // A-F
  return `${row}${seat}`;
}

// Build the flights search URL based on form style inputs.
// Inputs:
//  - from: origin IATA code (required)
//  - to: destination IATA code (required)
//  - depart: date string YYYY-MM-DD (required)
//  - ret: return date string YYYY-MM-DD (required for round trips)
//  - passengers: number (default 1)
// Returns path beginning with /book/flights?...
export type TripType = "round-trip" | "one-way";

type FlightSearchOptions = {
  from: string | undefined | null;
  to: string | undefined | null;
  depart: string | undefined | null;
  ret?: string | undefined | null;
  passengers?: string | number | null;
  tripType?: TripType;
};

export function getTodayISODate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function isValidISODate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  );
}

export function getFlightSearchValidationError(
  opts: FlightSearchOptions
): string | null {
  const { from, to, depart, ret, tripType } = opts;
  if (!from || !to) return "Select a departure and destination airport.";
  if (from === to)
    return "Choose different departure and destination airports.";
  if (!isValidISODate(depart)) return "Select a valid departure date.";
  if (depart < getTodayISODate())
    return "Departure date cannot be in the past.";

  const requiresReturn = tripType ? tripType === "round-trip" : Boolean(ret);
  if (requiresReturn) {
    if (!isValidISODate(ret)) return "Select a valid return date.";
    if (ret < depart)
      return "Return date must be on or after the departure date.";
  }

  return null;
}

export function buildFlightSearchURL(
  opts: FlightSearchOptions
): string | null {
  if (
    getFlightSearchValidationError(opts) ||
    !opts.from ||
    !opts.to ||
    !opts.depart
  ) {
    return null;
  }
  const { from, to, depart, ret, passengers, tripType } = opts;
  const isRoundTrip = tripType
    ? tripType === "round-trip"
    : Boolean(ret);
  const dpa = `${depart}T07:00:00.000Z`;
  const dpb = isRoundTrip ? `${ret}T07:00:00.000Z` : "";
  const params = new URLSearchParams();
  params.set('fromCode', from);
  params.set('toCode', to);
  params.set('passengers', (passengers ?? '1').toString());
  params.set('dpa', dpa);
  if (dpb) params.set('dpb', dpb);
  return `/book/flights?${params.toString()}`;
}
