import { useSyncExternalStore } from "react";
import { BookingDetail, BookingStatus } from "@/types/flight";

export const BOOKING_HISTORY_UPDATED_EVENT = "booking-history-updated";

const EMPTY_BOOKING_HISTORY: BookingDetail[] = [];
let cachedRaw: string | null | undefined;
let cachedBookings = EMPTY_BOOKING_HISTORY;

function isBookingDetail(value: unknown): value is BookingDetail {
  return (
    typeof value === "object" &&
    value !== null &&
    "ref" in value &&
    typeof value.ref === "string" &&
    "outboundFlight" in value &&
    typeof value.outboundFlight === "object" &&
    value.outboundFlight !== null &&
    "fromAirport" in value
  );
}

function getSnapshot(): BookingDetail[] {
  try {
    const raw = window.localStorage.getItem("bookings");
    if (raw === cachedRaw) return cachedBookings;
    cachedRaw = raw;
    if (!raw) {
      cachedBookings = EMPTY_BOOKING_HISTORY;
      return cachedBookings;
    }

    const parsed: unknown = JSON.parse(raw);
    cachedBookings = Array.isArray(parsed)
      ? parsed.filter(isBookingDetail)
      : EMPTY_BOOKING_HISTORY;
  } catch {
    cachedRaw = null;
    cachedBookings = EMPTY_BOOKING_HISTORY;
  }
  return cachedBookings;
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(BOOKING_HISTORY_UPDATED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(BOOKING_HISTORY_UPDATED_EVENT, callback);
  };
}

export function useBookingHistory() {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_BOOKING_HISTORY);
}

export function updateBookingStatus(
  ref: string,
  username: string,
  status: BookingStatus
): boolean {
  const raw = window.localStorage.getItem("bookings");
  if (!raw) return false;

  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("Saved booking history is not valid.");
  }

  let updated = false;
  const next = parsed.map((entry) => {
    if (
      !isBookingDetail(entry) ||
      entry.ref !== ref ||
      entry.user?.username !== username
    ) {
      return entry;
    }

    updated = true;
    return { ...entry, status };
  });

  if (!updated) return false;
  window.localStorage.setItem("bookings", JSON.stringify(next));
  window.dispatchEvent(new Event(BOOKING_HISTORY_UPDATED_EVENT));
  return true;
}
