"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import BookingSegment from "@/components/BookingSegment";
import FlightOption from "@/components/FlightOption";
import {
  BookingChange,
  BookingDetail,
  Flight,
} from "@/types/flight";
import {
  generateMockFlights,
  minutesToDuration,
} from "@/utils/mockFlightGenerator";
import {
  calculateFareChange,
  fromCents,
  FareChangeQuote,
} from "@/utils/bookingChanges";

function formatMoney(cents: number) {
  return `$${fromCents(cents).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function isBookingDetail(value: unknown): value is BookingDetail {
  return (
    typeof value === "object" &&
    value !== null &&
    "ref" in value &&
    "outboundFlight" in value &&
    "fromAirport" in value
  );
}

const ChangeBookingPage = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, user } = useAuth();
  const bookingRef = searchParams.get("ref");
  const segment = searchParams.get("segment");
  const invalidRequest =
    !bookingRef || (segment !== "outbound" && segment !== "inbound");
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      const path = window.location.pathname + window.location.search;
      router.replace(`/login?redirect=${encodeURIComponent(path)}`);
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user) return;
    if (invalidRequest) return;

    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem("bookings");
        const rows: unknown = raw ? JSON.parse(raw) : [];
        const found = Array.isArray(rows)
          ? rows.find(
              (row): row is BookingDetail =>
                isBookingDetail(row) &&
                row.ref === bookingRef &&
                row.user?.username === user.username
            )
          : undefined;
        const currentFlight =
          segment === "outbound"
            ? found?.outboundFlight
            : found?.inboundFlight;
        if (!found || !currentFlight) {
          setError("We couldn't find that flight in your bookings.");
          return;
        }

        const options = generateMockFlights({
          from: currentFlight.from,
          to: currentFlight.to,
          departISO: currentFlight.depart,
        }).outbound.map((flight) => ({
          ...flight,
          direction: currentFlight.direction,
        }));
        setBooking(found);
        setFlights(options);
      } catch {
        setError("We couldn't load this booking. Please try again.");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, bookingRef, invalidRequest, isAuthenticated, segment, user]);

  const currentFlight =
    booking && segment === "outbound"
      ? booking.outboundFlight
      : booking?.inboundFlight || null;
  const quote: FareChangeQuote | null = useMemo(() => {
    if (!booking || !currentFlight || !selectedFlight) return null;
    return calculateFareChange({
      previousFare: currentFlight.price,
      replacementFare: selectedFlight.price,
      passengers: booking.passengers,
      currentTotal: booking.total,
    });
  }, [booking, currentFlight, selectedFlight]);

  function confirmChange() {
    if (!booking || !currentFlight || !selectedFlight || !quote || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const raw = window.localStorage.getItem("bookings");
      const rows: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(rows)) throw new Error("Invalid booking storage.");
      let updated = false;
      const nextRows = rows.map((row) => {
        if (
          !isBookingDetail(row) ||
          row.ref !== booking.ref ||
          row.user?.username !== user?.username
        ) {
          return row;
        }

        const latestFlight =
          segment === "outbound" ? row.outboundFlight : row.inboundFlight;
        if (!latestFlight || latestFlight.id !== currentFlight.id) {
          throw new Error("This booking changed in another tab. Reload it.");
        }
        const latestQuote = calculateFareChange({
          previousFare: latestFlight.price,
          replacementFare: selectedFlight.price,
          passengers: row.passengers,
          currentTotal: row.total,
        });
        const change: BookingChange = {
          createdAt: Date.now(),
          segment: segment as "outbound" | "inbound",
          previousFlightId: latestFlight.id,
          newFlightId: selectedFlight.id,
          fareDifferenceCents: latestQuote.fareDifferenceCents,
          changeFeeCents: latestQuote.changeFeeCents,
          amountDueCents: latestQuote.amountDueCents,
          creditCents: latestQuote.creditCents,
        };
        updated = true;
        return {
          ...row,
          ...(segment === "outbound"
            ? { outboundId: selectedFlight.id, outboundFlight: selectedFlight }
            : { inboundId: selectedFlight.id, inboundFlight: selectedFlight }),
          total: fromCents(latestQuote.totalAfterChangeCents),
          changeHistory: [...(row.changeHistory || []), change],
        };
      });

      if (!updated) throw new Error("This booking is no longer available.");
      window.localStorage.setItem("bookings", JSON.stringify(nextRows));
      router.push("/booked");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn't save this change. Please try again."
      );
      setSaving(false);
    }
  }

  if (authLoading || (!isAuthenticated && !error)) {
    return <p className="p-6 text-sm text-gray-500">Loading booking...</p>;
  }
  if (!isAuthenticated) return null;
  const visibleError = invalidRequest
    ? "This booking change link is invalid."
    : error;

  return (
    <section className="w-full md:pt-16 pb-8 px-5 sm:px-8">
      <div className="max-w-5xl mx-auto mb-6">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
          Change your flight
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Choose a replacement for this flight. The other leg of a round trip
          will stay unchanged.
        </p>
      </div>
      <div className="mx-auto max-w-5xl space-y-6">
        {visibleError && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-4 text-sm text-red-700"
          >
            {visibleError}
          </p>
        )}
        {booking && currentFlight && (
          <>
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Currently booked
              </p>
              <BookingSegment
                label={segment === "outbound" ? "OUTBOUND" : "RETURN"}
                flight={currentFlight}
              />
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-lg font-semibold">Available flights</h2>
              <ul className="space-y-3">
                {flights.map((flight) => (
                  <FlightOption
                    key={flight.id}
                    flight={flight}
                    selected={selectedFlight?.id === flight.id}
                    onSelect={setSelectedFlight}
                    formatDuration={minutesToDuration}
                  />
                ))}
              </ul>
              {quote && selectedFlight && (
                <div className="mt-5 rounded-xl bg-gray-50 p-4 text-sm">
                  <h3 className="font-semibold">Change summary</h3>
                  <dl className="mt-3 space-y-2 text-gray-600">
                    <div className="flex justify-between gap-4">
                      <dt>
                        Fare difference ({booking.passengers} passenger
                        {booking.passengers === 1 ? "" : "s"})
                      </dt>
                      <dd className="font-medium text-gray-900">
                        {quote.fareDifferenceCents < 0 ? "−" : "+"}
                        {formatMoney(Math.abs(quote.fareDifferenceCents))}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>Change fee ($35 per passenger)</dt>
                      <dd className="font-medium text-gray-900">
                        {formatMoney(quote.changeFeeCents)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 border-t border-gray-200 pt-2 font-semibold text-gray-900">
                      <dt>
                        {quote.amountDueCents > 0
                          ? "Amount due"
                          : quote.creditCents > 0
                          ? "Credit to booking"
                          : "No balance due"}
                      </dt>
                      <dd>
                        {formatMoney(
                          quote.amountDueCents || quote.creditCents
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
              <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-gray-200 pt-4">
                <button
                  type="button"
                  onClick={() => router.push("/booked")}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    !selectedFlight ||
                    selectedFlight.id === currentFlight.id ||
                    saving
                  }
                  onClick={confirmChange}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  {saving ? "Saving..." : "Confirm flight change"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default ChangeBookingPage;
