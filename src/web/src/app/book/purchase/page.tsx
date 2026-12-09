"use client";
import { useState, useMemo, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Booking from "@/components/Booking";
import { useBooking } from "@/components/BookingProvider";
import AirportData from "@/data/airports.json";
import { Airport, BookingRecord, BookingDetail } from "@/types/flight";
import { useAuth } from "@/components/AuthProvider";

const IDEMPOTENCY_STORAGE_KEY = "bookingIdempotencyAttempt";

interface PurchaseAttempt {
  fingerprint: string;
  key: string;
}

const PurchasePage = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [purchasing, setPurchasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const purchaseAttemptRef = useRef<PurchaseAttempt | null>(null);
  const fromCode = searchParams.get("fromCode");
  const toCode = searchParams.get("toCode");
  const dpa = searchParams.get("dpa");

  const {
    outbound,
    inbound,
    passengers: contextPassengers,
    clearSelection,
    hydrated,
  } = useBooking();

  const outboundId = searchParams.get("outboundId");
  const { isAuthenticated, user } = useAuth();
  const currentPathWithQuery = useMemo(() => {
    if (typeof window === "undefined") return "/book/purchase";
    return window.location.pathname + window.location.search;
  }, []);

  const passengersParam =
    searchParams.get("passengers") || String(contextPassengers || 1);
  const passengers = contextPassengers || Number(passengersParam) || 1;

  const fromAirport = AirportData.find((a) => a.code === fromCode) as
    | Airport
    | undefined;
  const toAirport = AirportData.find((a) => a.code === toCode) as
    | Airport
    | undefined;

  if (!fromAirport || !toAirport || !dpa) {
    return (
      <section className="w-full md:pt-16 pb-4 md:pb-10 px-5 sm:px-8">
        <div className="max-w-3xl mx-auto rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-6">
          <h1 className="text-2xl font-bold tracking-tight mb-2">Purchase</h1>
          <p className="text-sm text-red-600">
            Missing required booking details.
          </p>
        </div>
      </section>
    );
  }

  if (!outbound && (outboundId || !hydrated)) {
    return (
      <section className="w-full md:pt-16 pb-4 md:pb-10 px-5 sm:px-8">
        <div className="max-w-3xl mx-auto rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-6">
          <h1 className="text-2xl font-bold tracking-tight mb-2">Purchase</h1>
          <p className="text-sm text-gray-500">Loading selection...</p>
        </div>
      </section>
    );
  }

  if (!outbound) {
    return (
      <section className="w-full md:pt-16 pb-4 md:pb-10 px-5 sm:px-8">
        <div className="max-w-3xl mx-auto rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-6">
          <h1 className="text-2xl font-bold tracking-tight mb-2">Purchase</h1>
          <p className="text-sm text-red-600">
            No flight selected.{" "}
            <button className="underline" onClick={() => router.push("/book")}>
              Return to search
            </button>
          </p>
        </div>
      </section>
    );
  }

  const total = (outbound.price + (inbound ? inbound.price : 0)) * passengers;

  async function handlePurchase() {
    if (purchasing) return;
    if (!isAuthenticated) return;
    setPurchasing(true);
    setError(null);
    try {
      const requestDetails = {
        passengers,
        outboundId: outbound!.id,
        inboundId: inbound?.id || null,
        fromCode: fromAirport!.code,
        toCode: toAirport!.code,
        departISO: dpa,
        returnISO: searchParams.get("dpb"),
        user: user ? { username: user.username } : null,
      };
      const fingerprint = JSON.stringify(requestDetails);
      let attempt =
        purchaseAttemptRef.current?.fingerprint === fingerprint
          ? purchaseAttemptRef.current
          : null;
      if (!attempt) {
        try {
          const stored = sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY);
          if (stored) {
            const parsed: unknown = JSON.parse(stored);
            if (
              parsed &&
              typeof parsed === "object" &&
              "fingerprint" in parsed &&
              parsed.fingerprint === fingerprint &&
              "key" in parsed &&
              typeof parsed.key === "string"
            ) {
              attempt = { fingerprint, key: parsed.key };
            }
          }
        } catch {
          // Session storage is optional; the in-memory key still protects retries.
        }
      }
      if (!attempt) {
        attempt = { fingerprint, key: crypto.randomUUID() };
      }
      purchaseAttemptRef.current = attempt;
      try {
        sessionStorage.setItem(
          IDEMPOTENCY_STORAGE_KEY,
          JSON.stringify(attempt)
        );
      } catch {
        // Session storage is optional; the in-memory key still protects retries.
      }

      const res = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...requestDetails,
          idempotencyKey: attempt.key,
        }),
      });
      const data: {
        ok?: boolean;
        bookingRef?: unknown;
        total?: unknown;
        error?: unknown;
      } = await res.json();
      if (
        !res.ok ||
        data.ok !== true ||
        typeof data.bookingRef !== "string" ||
        typeof data.total !== "number"
      ) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Failed to complete purchase. Please try again."
        );
        return;
      }
      const bookingRef = data.bookingRef;
      const confirmedTotal = data.total;
      purchaseAttemptRef.current = null;
      try {
        sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
      } catch {
        // A stale key is harmless because each new selection has a new fingerprint.
      }
      try {
        // Clear any in-progress selection now that booking is finalized
        window.localStorage.removeItem("bookingSelection");
        // Persist the completed booking so the confirmation page (or future pages)
        // can load it directly without reconstructing from query params/context.
        const bookingRecord: BookingRecord = {
          ref: bookingRef,
          createdAt: Date.now(),
          passengers,
          outboundId: outbound!.id,
          inboundId: inbound?.id || null,
          total: confirmedTotal,
          user: user ? { username: user.username } : null,
        };
        // Unified persisted booking detail (superset of BookingRecord)
        const persisted: BookingDetail = {
          ...bookingRecord,
          // flatten flights & airports to avoid nested redundant objects
          outboundFlight: outbound!,
          inboundFlight: inbound || null,
          fromAirport: fromAirport!,
          toAirport: toAirport!,
        };
        // Append to bookings array in localStorage (legacy entries with old shape are still read and normalized)
        const existingRaw = window.localStorage.getItem("bookings");
        let arr: unknown[] = [];
        if (existingRaw) {
          try {
            arr = JSON.parse(existingRaw);
            if (!Array.isArray(arr)) arr = [];
          } catch {
            arr = [];
          }
        }
        arr.push(persisted);
        window.localStorage.setItem("bookings", JSON.stringify(arr));
      } catch {}
      router.push(`/book/confirmation`);
    } catch {
      setError("Failed to complete purchase. Please try again.");
    } finally {
      setPurchasing(false);
    }
  }

  return (
    <>
      <Booking
        passengerName="Paul" // placeholder; would come from user profile
        outbound={outbound}
        inbound={inbound || undefined}
        passengers={passengers}
        fromAirport={fromAirport}
        toAirport={toAirport}
        total={total}
        purchasing={purchasing}
        onPurchase={handlePurchase}
        onCancel={() => {
          clearSelection();
          router.back();
        }}
        disablePurchase={!isAuthenticated}
        disablePurchaseNote={
          !isAuthenticated ? (
            <span>
              <a
                href={`/login?redirect=${encodeURIComponent(
                  currentPathWithQuery
                )}`}
                className="underline text-blue-600 font-medium"
              >
                Sign in
              </a>{" "}
              to finish your booking.
            </span>
          ) : null
        }
      />
      {error ? (
        <p className="px-6 -mt-3 text-xs text-red-600 font-medium">{error}</p>
      ) : null}
    </>
  );
};

export default PurchasePage;
