import { NextResponse } from "next/server";
import { BookingRecord } from "@/types/flight";
import { generateBookingRef } from "@/utils/mockBookingGenerator";
import {
  confirmSeatAssignments,
  isValidSeatSessionId,
  SeatAssignments,
} from "@/utils/seatHolds";

const bookings: Record<string, BookingRecord> = {};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (
      !body ||
      typeof body !== "object" ||
      !Number.isInteger(body.passengers) ||
      body.passengers < 1 ||
      body.passengers > 6 ||
      typeof body.outboundId !== "string" ||
      !body.outboundId ||
      (body.inboundId !== null &&
        body.inboundId !== undefined &&
        typeof body.inboundId !== "string") ||
      !Number.isFinite(body.total) ||
      !isValidSeatSessionId(body.sessionId) ||
      !body.seats ||
      typeof body.seats !== "object" ||
      !Array.isArray(body.seats.outbound)
    ) {
      return NextResponse.json(
        { ok: false, error: "The booking details are invalid." },
        { status: 400 }
      );
    }

    const inboundId = body.inboundId ?? null;
    const seatResult = confirmSeatAssignments(
      body.sessionId,
      body.outboundId,
      inboundId,
      body.seats as SeatAssignments,
      body.passengers
    );
    if (!seatResult.ok) {
      return NextResponse.json(
        { ok: false, error: seatResult.error },
        { status: 409 }
      );
    }

    const ref = generateBookingRef();
    const created: BookingRecord = {
      ref,
      createdAt: Date.now(),
      passengers: body.passengers,
      outboundId: body.outboundId,
      inboundId,
      seats: body.seats,
      total: body.total,
      user: body.user && typeof body.user === 'object' ? { username: body.user.username } : null,
    };
    bookings[ref] = created;
    return NextResponse.json({ ok: true, bookingRef: ref });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to create booking" }, { status: 400 });
  }
}

export async function GET() {
  // list most recent (debug)
  return NextResponse.json({ count: Object.keys(bookings).length });
}
