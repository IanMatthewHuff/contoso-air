"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import BookingSegment from "@/components/BookingSegment";
import { useBookingHistory, updateBookingStatus } from "@/utils/bookingStorage";

export default function BookingDetailsPage() {
  const { ref } = useParams<{ ref: string }>();
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, user } = useAuth();
  const bookings = useBookingHistory();
  const booking = useMemo(
    () =>
      user
        ? bookings.find(
            (saved) =>
              saved.ref === ref && saved.user?.username === user.username
          ) || null
        : null,
    [bookings, ref, user]
  );
  const [confirmingCancellation, setConfirmingCancellation] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      const path = window.location.pathname + window.location.search;
      router.replace(`/login?redirect=${encodeURIComponent(path)}`);
    }
  }, [authLoading, isAuthenticated, router]);

  function confirmCancellation() {
    if (!user || !booking) return;
    setError(null);
    try {
      const saved = updateBookingStatus(
        booking.ref,
        user.username,
        "cancelled"
      );
      if (!saved) {
        setError("This booking could not be found in your saved history.");
        return;
      }
      setConfirmingCancellation(false);
    } catch {
      setError("Cancellation could not be saved. Please try again.");
    }
  }

  if (authLoading) {
    return (
      <section className="w-full px-5 py-12 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm text-gray-600">Loading booking details...</p>
        </div>
      </section>
    );
  }

  if (!isAuthenticated) return null;

  if (!booking) {
    return (
      <section className="w-full px-5 py-12 sm:px-8">
        <div className="mx-auto max-w-3xl rounded-2xl bg-gray-50 p-6 ring-1 ring-gray-200">
          <h1 className="text-2xl font-bold">Booking not found</h1>
          <p className="mt-2 text-sm text-gray-600">
            This booking is not in your saved history.
          </p>
          <Link
            href="/booked"
            className="mt-5 inline-flex text-sm font-semibold text-blue-700 hover:underline"
          >
            Back to bookings
          </Link>
        </div>
      </section>
    );
  }

  const cancelled = booking.status === "cancelled";

  return (
    <section className="w-full px-5 py-10 md:py-16 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/booked"
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          ← Back to bookings
        </Link>
        <div className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
              Booking details
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Reference: <span className="font-mono font-semibold">{booking.ref}</span>
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-semibold ${
              cancelled
                ? "bg-red-100 text-red-800"
                : "bg-green-100 text-green-800"
            }`}
          >
            {cancelled ? "Cancelled" : "Confirmed"}
          </span>
        </div>

        <div className="grid items-start gap-6 md:grid-cols-3">
          <div className="space-y-5 md:col-span-2">
            <div className="rounded-2xl border border-gray-200 bg-white/70 p-5 shadow-sm">
              <BookingSegment
                label="OUTBOUND"
                flight={booking.outboundFlight}
              />
              {booking.inboundFlight && (
                <div className="mt-5">
                  <BookingSegment
                    label="RETURN"
                    flight={booking.inboundFlight}
                  />
                </div>
              )}
            </div>
            {cancelled ? (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
                This booking has been cancelled. The status is saved in this
                browser.
              </p>
            ) : confirmingCancellation ? (
              <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="cancel-booking-title"
                className="rounded-xl border border-amber-300 bg-amber-50 p-4"
              >
                <h2 id="cancel-booking-title" className="font-semibold">
                  Cancel this booking?
                </h2>
                <p className="mt-1 text-sm text-gray-700">
                  This will mark booking {booking.ref} as cancelled in your
                  saved history.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={confirmCancellation}
                    className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                  >
                    Confirm cancellation
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingCancellation(false)}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50"
                  >
                    Keep booking
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingCancellation(true)}
                className="rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                Cancel booking
              </button>
            )}
            {error && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            )}
          </div>

          <aside className="rounded-2xl border border-gray-200 bg-white/70 p-5 shadow-sm">
            <h2 className="text-base font-semibold">Trip summary</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-gray-600">Passengers</dt>
                <dd className="font-medium">{booking.passengers}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-gray-600">Booked</dt>
                <dd className="font-medium">
                  {new Date(booking.createdAt).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-gray-200 pt-3">
                <dt className="font-semibold">Total</dt>
                <dd className="font-bold">
                  $
                  {booking.total.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    </section>
  );
}
