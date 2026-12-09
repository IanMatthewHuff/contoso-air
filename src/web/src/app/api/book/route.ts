import { NextResponse } from "next/server";
import AirportData from "@/data/airports.json";
import { Airport, BookingRecord } from "@/types/flight";
import { generateBookingRef } from "@/utils/mockBookingGenerator";
import { generateMockFlights } from "@/utils/mockFlightGenerator";

const bookings: Record<string, BookingRecord> = {};
const idempotencyKeys = new Map<
  string,
  { fingerprint: string; bookingRef: string }
>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCanonicalDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const timestamp = Date.parse(value);
  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString() === value
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid booking request" },
      { status: 400 }
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Invalid booking request" },
      { status: 400 }
    );
  }

  const {
    passengers,
    outboundId,
    inboundId,
    fromCode,
    toCode,
    departISO,
    returnISO,
    idempotencyKey,
  } = body;
  const key =
    typeof idempotencyKey === "string" ? idempotencyKey.trim() : "";

  if (
    typeof passengers !== "number" ||
    !Number.isSafeInteger(passengers) ||
    passengers < 1 ||
    typeof outboundId !== "string" ||
    outboundId.length === 0 ||
    typeof fromCode !== "string" ||
    typeof toCode !== "string" ||
    !isCanonicalDate(departISO) ||
    (returnISO !== null &&
      returnISO !== undefined &&
      !isCanonicalDate(returnISO)) ||
    (inboundId !== null &&
      inboundId !== undefined &&
      (typeof inboundId !== "string" || inboundId.length === 0)) ||
    key.length < 1 ||
    key.length > 128
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid booking details" },
      { status: 400 }
    );
  }

  const airports = AirportData as Airport[];
  const from = airports.find((airport) => airport.code === fromCode);
  const to = airports.find((airport) => airport.code === toCode);
  if (!from || !to || fromCode === toCode) {
    return NextResponse.json(
      { ok: false, error: "Invalid flight route" },
      { status: 400 }
    );
  }

  const flights = generateMockFlights({
    from,
    to,
    departISO,
    returnISO: typeof returnISO === "string" ? returnISO : null,
  });
  const outbound = flights.outbound.find((flight) => flight.id === outboundId);
  const inbound =
    typeof inboundId === "string"
      ? flights.inbound.find((flight) => flight.id === inboundId)
      : null;

  if (!outbound || (inboundId && !inbound)) {
    return NextResponse.json(
      { ok: false, error: "Selected flight is no longer available" },
      { status: 400 }
    );
  }

  const total = (outbound.price + (inbound?.price ?? 0)) * passengers;
  if (!Number.isSafeInteger(total)) {
    return NextResponse.json(
      { ok: false, error: "Invalid booking total" },
      { status: 400 }
    );
  }

  const user =
    isRecord(body.user) && typeof body.user.username === "string"
      ? { username: body.user.username }
      : null;
  const fingerprint = JSON.stringify({
    passengers,
    outboundId,
    inboundId: inbound?.id ?? null,
    fromCode,
    toCode,
    departISO,
    returnISO: typeof returnISO === "string" ? returnISO : null,
    user,
  });
  const previous = idempotencyKeys.get(key);
  if (previous) {
    if (previous.fingerprint !== fingerprint) {
      return NextResponse.json(
        {
          ok: false,
          error: "This booking request key was already used for different details",
        },
        { status: 409 }
      );
    }
    return NextResponse.json({
      ok: true,
      bookingRef: previous.bookingRef,
      total,
    });
  }

  let ref = generateBookingRef();
  while (bookings[ref]) ref = generateBookingRef();
  const created: BookingRecord = {
    ref,
    createdAt: Date.now(),
    passengers,
    outboundId,
    inboundId: inbound?.id ?? null,
    total,
    user,
  };
  bookings[ref] = created;
  idempotencyKeys.set(key, { fingerprint, bookingRef: ref });
  return NextResponse.json({ ok: true, bookingRef: ref, total });
}

export async function GET() {
  // list most recent (debug)
  return NextResponse.json({ count: Object.keys(bookings).length });
}
