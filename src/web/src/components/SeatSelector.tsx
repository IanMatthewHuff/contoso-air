"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SeatStatus } from "@/utils/seatHolds";

interface SeatSelectorProps {
  flightId: string;
  label: string;
  passengers: number;
  sessionId: string;
  selectedSeats: string[];
  onSelectedSeatsChange: (seats: string[]) => void;
}

const columns = ["A", "B", "C", "D", "E", "F"];

export default function SeatSelector({
  flightId,
  label,
  passengers,
  sessionId,
  selectedSeats,
  onSelectedSeatsChange,
}: SeatSelectorProps) {
  const [seatMap, setSeatMap] = useState<SeatStatus[]>([]);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!sessionId) return;
    try {
      const response = await fetch(
        `/api/book/seats?flightId=${encodeURIComponent(flightId)}&sessionId=${encodeURIComponent(sessionId)}`
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to load seats.");
      }
      const nextSeatMap = data.seats as SeatStatus[];
      setSeatMap(nextSeatMap);
      setExpiresAt(data.expiresAt ?? null);
      setError(null);
      const ownedSeats = nextSeatMap
        .filter((seat) => seat.heldByYou)
        .map((seat) => seat.seat);
      if (selectedSeats.length === 0 && ownedSeats.length > 0) {
        onSelectedSeatsChange(ownedSeats.slice(0, passengers));
      } else {
        const stillHeld = selectedSeats.filter((seat) =>
          ownedSeats.includes(seat)
        );
        if (stillHeld.length !== selectedSeats.length) {
          onSelectedSeatsChange(stillHeld);
        }
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load seats."
      );
    } finally {
      setLoading(false);
    }
  }, [flightId, onSelectedSeatsChange, passengers, selectedSeats, sessionId]);

  const updateHold = useCallback(
    async (seats: string[]) => {
      const response = await fetch("/api/book/seats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flightId, sessionId, seats }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to hold these seats.");
      }
      setExpiresAt(data.expiresAt ?? null);
      return true;
    },
    [flightId, sessionId]
  );

  useEffect(() => {
    if (!sessionId) return;
    const initialRefresh = window.setTimeout(() => void refresh(), 0);
    const refreshTimer = window.setInterval(() => void refresh(), 15000);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(refreshTimer);
      window.clearInterval(clockTimer);
    };
  }, [refresh, sessionId]);

  const seatsById = useMemo(
    () => new Map(seatMap.map((seat) => [seat.seat, seat])),
    [seatMap]
  );
  const remainingSeconds = expiresAt
    ? Math.max(0, Math.ceil((expiresAt - now) / 1000))
    : null;

  function renderSeat(row: number, column: string) {
    const seat = `${row}${column}`;
    const status = seatsById.get(seat);
    const selected = selectedSeats.includes(seat);
    const unavailable =
      !status ||
      status.status === "booked" ||
      (status.status === "held" && !status.heldByYou);
    const seatClass = selected
      ? "bg-blue-600 text-white"
      : status?.status === "booked"
        ? "bg-gray-300 text-gray-500"
        : status?.status === "held"
          ? "bg-amber-200 text-amber-900"
          : "bg-white text-gray-700 ring-1 ring-gray-300 hover:bg-blue-50";

    return (
      <button
        key={seat}
        type="button"
        aria-label={`Seat ${seat}, ${selected ? "selected" : status?.status ?? "loading"}`}
        aria-pressed={selected}
        disabled={unavailable || updating}
        onClick={() => void toggleSeat(seat)}
        className={`h-9 w-10 rounded-md text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-70 ${seatClass}`}
      >
        {seat}
      </button>
    );
  }

  async function toggleSeat(seat: string) {
    if (updating) return;
    const status = seatsById.get(seat);
    if (!status || (status.status !== "available" && !status.heldByYou)) return;
    if (status.heldByYou && !selectedSeats.includes(seat)) return;
    if (!status.heldByYou && selectedSeats.length >= passengers) return;

    const nextSeats = selectedSeats.includes(seat)
      ? selectedSeats.filter((selected) => selected !== seat)
      : [...selectedSeats, seat];
    setUpdating(true);
    setError(null);
    try {
      await updateHold(nextSeats);
      onSelectedSeatsChange(nextSeats);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to hold this seat."
      );
      await refresh();
    } finally {
      setUpdating(false);
    }
  }

  return (
    <fieldset
      className="rounded-xl border border-gray-200 bg-white/70 p-4"
      aria-label={`${label} seat map`}
    >
      <legend className="px-1 text-sm font-semibold">{label} seats</legend>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span>
          Selected {selectedSeats.length} of {passengers} traveler seats
        </span>
        {remainingSeconds !== null && remainingSeconds > 0 ? (
          <span aria-live="polite">
            Held for {Math.floor(remainingSeconds / 60)}:
            {String(remainingSeconds % 60).padStart(2, "0")}
          </span>
        ) : null}
      </div>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-600">
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm bg-white ring-1 ring-gray-300" />Available</span>
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm bg-blue-600" />Your seat</span>
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm bg-amber-200" />Held</span>
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm bg-gray-300" />Booked</span>
      </div>
      {loading ? (
        <p className="text-xs text-gray-500">Loading seat map...</p>
      ) : (
        <div className="max-h-80 overflow-y-auto rounded-lg bg-gray-50 p-3">
          <div className="mx-auto flex w-fit flex-col gap-1">
            {Array.from({ length: 30 }, (_, row) => (
              <div
                key={row + 1}
                className="grid grid-cols-[repeat(3,2.5rem)_1rem_repeat(3,2.5rem)] items-center gap-1"
              >
                {columns.slice(0, 3).map((column) => {
                  return renderSeat(row + 1, column);
                })}
                <span className="col-start-4" aria-hidden />
                {columns.slice(3).map((column) => {
                  return renderSeat(row + 1, column);
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
