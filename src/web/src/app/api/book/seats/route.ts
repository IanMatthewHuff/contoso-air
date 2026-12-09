import { NextResponse } from "next/server";
import {
  getSeatMap,
  isValidSeatId,
  isValidSeatSessionId,
  replaceSeatHolds,
  releaseSeatHolds,
} from "@/utils/seatHolds";

function validFlightId(flightId: unknown): flightId is string {
  return typeof flightId === "string" && flightId.length > 0 && flightId.length <= 128;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const flightId = params.get("flightId");
  const sessionId = params.get("sessionId");
  if (!validFlightId(flightId) || !isValidSeatSessionId(sessionId)) {
    return NextResponse.json(
      { error: "A valid flight and seat session are required." },
      { status: 400 }
    );
  }
  return NextResponse.json(getSeatMap(flightId, sessionId));
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { flightId, sessionId, seats } = body;
    if (
      !validFlightId(flightId) ||
      !isValidSeatSessionId(sessionId) ||
      !Array.isArray(seats) ||
      seats.length > 6 ||
      !seats.every(isValidSeatId) ||
      new Set(seats).size !== seats.length
    ) {
      return NextResponse.json(
        { error: "The seat selection is invalid." },
        { status: 400 }
      );
    }

    const result = replaceSeatHolds(flightId, sessionId, seats);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: "One or more seats are no longer available.",
          conflictSeats: result.conflictSeats,
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: true, expiresAt: result.expiresAt });
  } catch {
    return NextResponse.json(
      { error: "Failed to update seat holds." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    if (!isValidSeatSessionId(body.sessionId)) {
      return NextResponse.json(
        { error: "A valid seat session is required." },
        { status: 400 }
      );
    }
    releaseSeatHolds(body.sessionId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to release seat holds." },
      { status: 400 }
    );
  }
}
