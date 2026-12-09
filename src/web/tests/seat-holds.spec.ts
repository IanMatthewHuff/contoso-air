import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("seat holds block competing travelers and become booked atomically", async ({
  request,
}) => {
  const suffix = `${Date.now()}-${randomUUID()}`;
  const flightId = `seat-hold-test-${suffix}`;
  const ownerSession = `owner-${suffix}`;
  const otherSession = `other-${suffix}`;

  const hold = await request.post("/api/book/seats", {
    data: { flightId, sessionId: ownerSession, seats: ["1A"] },
  });
  expect(hold.ok()).toBeTruthy();
  const holdData = await hold.json();
  expect(holdData.expiresAt).toBeGreaterThan(Date.now());

  const conflict = await request.post("/api/book/seats", {
    data: { flightId, sessionId: otherSession, seats: ["1A"] },
  });
  expect(conflict.status()).toBe(409);

  const booking = await request.post("/api/book", {
    data: {
      passengers: 2,
      outboundId: flightId,
      inboundId: null,
      total: 250,
      sessionId: ownerSession,
      seats: { outbound: ["1A", "1B"], inbound: [] },
    },
  });
  expect(booking.status()).toBe(409);

  const expandedHold = await request.post("/api/book/seats", {
    data: { flightId, sessionId: ownerSession, seats: ["1A", "1B"] },
  });
  expect(expandedHold.ok()).toBeTruthy();

  const confirmedBooking = await request.post("/api/book", {
    data: {
      passengers: 2,
      outboundId: flightId,
      inboundId: null,
      total: 250,
      sessionId: ownerSession,
      seats: { outbound: ["1A", "1B"], inbound: [] },
    },
  });
  expect(confirmedBooking.ok()).toBeTruthy();

  const mapResponse = await request.get(
    `/api/book/seats?flightId=${encodeURIComponent(flightId)}&sessionId=${encodeURIComponent(otherSession)}`
  );
  const map = await mapResponse.json();
  expect(
    map.seats
      .filter((seat: { seat: string }) => ["1A", "1B"].includes(seat.seat))
      .every((seat: { status: string }) => seat.status === "booked")
  ).toBeTruthy();
});
