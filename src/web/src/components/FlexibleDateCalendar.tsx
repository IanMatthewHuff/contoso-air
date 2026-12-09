"use client";

import { useMemo, useState } from "react";
import { Airport } from "@/types/flight";
import { generateMockFlights } from "@/utils/mockFlightGenerator";

interface FlexibleDateCalendarProps {
  departureDate: string;
  fromAirport: Airport;
  toAirport: Airport;
  onDateSelect: (date: string) => void;
}

const DAYS_TO_SHOW = 7;
const HALF_WINDOW = Math.floor(DAYS_TO_SHOW / 2);

const FlexibleDateCalendar = ({
  departureDate,
  fromAirport,
  toAirport,
  onDateSelect,
}: FlexibleDateCalendarProps) => {
  const [weekOffset, setWeekOffset] = useState(0);

  const dates = useMemo(() => {
    const selectedDate = new Date(departureDate);
    if (Number.isNaN(selectedDate.getTime())) return [];

    return Array.from({ length: DAYS_TO_SHOW }, (_, index) => {
      const date = new Date(selectedDate);
      date.setUTCDate(
        selectedDate.getUTCDate() +
          weekOffset * DAYS_TO_SHOW +
          index -
          HALF_WINDOW
      );
      const dateISO = date.toISOString();
      const { outbound } = generateMockFlights({
        from: fromAirport,
        to: toAirport,
        departISO: dateISO,
      });

      return {
        date: dateISO.slice(0, 10),
        fare: Math.min(...outbound.map((flight) => flight.price)),
      };
    });
  }, [departureDate, fromAirport, toAirport, weekOffset]);

  if (dates.length === 0) return null;

  const lowestFare = Math.min(...dates.map(({ fare }) => fare));

  return (
    <section
      aria-label="Flexible date fares"
      className="rounded-2xl bg-white/70 p-4 shadow-sm ring-1 ring-gray-200 sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            Compare nearby dates
          </h2>
          <p className="text-xs text-gray-600">
            Lowest fare per passenger, one way
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Show previous 7 days"
            onClick={() => setWeekOffset((offset) => offset - 1)}
            className="rounded-md border border-gray-300 px-2.5 py-1 text-sm text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-500"
          >
            Previous
          </button>
          <button
            type="button"
            aria-label="Show next 7 days"
            onClick={() => setWeekOffset((offset) => offset + 1)}
            className="rounded-md border border-gray-300 px-2.5 py-1 text-sm text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-500"
          >
            Next
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {dates.map(({ date, fare }) => {
          const selected = date === departureDate.slice(0, 10);
          const lowest = fare === lowestFare;
          const dateObject = new Date(`${date}T00:00:00.000Z`);
          const weekday = dateObject.toLocaleDateString("en-US", {
            weekday: "short",
            timeZone: "UTC",
          });
          const monthAndDay = dateObject.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          });

          return (
            <button
              key={date}
              type="button"
              aria-label={`Choose departure date ${date} for $${fare} per passenger`}
              aria-pressed={selected}
              onClick={() => onDateSelect(date)}
              className={`flex min-h-24 flex-col items-center justify-center rounded-xl border px-2 py-2 text-sm transition focus-visible:outline-2 focus-visible:outline-blue-500 ${
                selected
                  ? "border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-200"
                  : "border-gray-200 bg-white text-gray-800 hover:border-blue-400"
              }`}
            >
              <span className="text-xs font-medium text-gray-600">
                {weekday}
              </span>
              <span className="font-semibold">{monthAndDay}</span>
              <span
                className={`mt-1 min-h-4 text-[10px] font-semibold ${
                  lowest ? "text-green-700" : "text-transparent"
                }`}
              >
                {lowest ? "Lowest fare" : "\u00a0"}
              </span>
              <span className="font-bold tabular-nums">${fare}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default FlexibleDateCalendar;
