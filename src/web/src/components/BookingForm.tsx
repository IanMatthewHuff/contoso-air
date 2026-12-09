"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AirportData from "@/data/airports.json";
import { Airport } from "@/types/flight";
import {
  buildFlightSearchURL,
  getFlightSearchValidationError,
} from "@/utils/mockBookingGenerator";
import type { TripType } from "@/utils/mockBookingGenerator";

const airports: Airport[] = AirportData.sort((a, b) =>
  a.city.localeCompare(b.city)
);

const Book = () => {
  const router = useRouter();
  const [tripType, setTripType] = useState<TripType>("round-trip");
  const [departDate, setDepartDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const options = {
      from: (form.querySelector("#from") as HTMLSelectElement)?.value,
      to: (form.querySelector("#to") as HTMLSelectElement)?.value,
      passengers:
        (form.querySelector("#passengers") as HTMLSelectElement)?.value || "1",
      depart: departDate,
      ret: tripType === "round-trip" ? returnDate : null,
      tripType,
    };
    const validationError = getFlightSearchValidationError(options);
    if (validationError) {
      setSearchError(validationError);
      return;
    }

    const url = buildFlightSearchURL(options);
    if (!url) {
      setSearchError("Unable to search flights. Please check your selection.");
      return;
    }
    setSearchError(null);
    router.push(url);
  };

  return (
    <section className="w-full md:pt-16 pb-4 md:pb-10 px-5 sm:px-8">
      <div className="max-w-6xl mx-auto mb-6">
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold  tracking-tight">
          Book a trip
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          Choose your route, dates and passengers to see available flights.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="mx-auto w-full max-w-6xl rounded-3xl bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60 ring-1 ring-gray-200 shadow-sm px-5 sm:px-6 py-4 md:py-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex rounded-full bg-gray-100 p-1 text-sm font-medium"
            role="group"
            aria-label="Trip type"
          >
            {([
              ["round-trip", "Round trip"],
              ["one-way", "One way"],
            ] as const).map(([type, label]) => {
              const active = tripType === type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTripType(type);
                    setSearchError(null);
                  }}
                  className={`relative rounded-full px-4 py-1.5 ${
                    active ? "bg-blue-600 text-white shadow" : "text-gray-600"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="passengers" className="sr-only">
              Passengers
            </label>
            <select
              id="passengers"
              className="min-w-[140px] rounded-md border-0 bg-transparent px-3 py-2 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-blue-500"
              defaultValue="1"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{`${n} ${
                  n === 1 ? "Passenger" : "Passengers"
                }`}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-5">
          <div className="group relative">
            <label
              htmlFor="from"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-700 mb-1"
            >
              From
            </label>
            <select
              id="from"
              defaultValue=""
              required
              onChange={() => setSearchError(null)}
              className="w-full appearance-none rounded-lg border-0 ring-1 ring-inset ring-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 shadow-sm focus:ring-2 focus:ring-blue-500"
            >
              <option value="" disabled>
                Select departure
              </option>
              {airports.map((airport) => (
                <option key={airport.code} value={airport.code}>
                  {airport.city} ({airport.code})
                </option>
              ))}
            </select>
          </div>
          {/* To */}
          <div className="group relative">
            <label
              htmlFor="to"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-700 mb-1"
            >
              To
            </label>
            <select
              id="to"
              defaultValue=""
              required
              onChange={() => setSearchError(null)}
              className="w-full appearance-none rounded-lg border-0 ring-1 ring-inset ring-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 shadow-sm focus:ring-2 focus:ring-blue-500"
            >
              <option value="" disabled>
                Select destination
              </option>
              {airports.map((airport) => (
                <option key={airport.code} value={airport.code}>
                  {airport.city} ({airport.code})
                </option>
              ))}
            </select>
          </div>
          <div className="group relative">
            <label
              htmlFor="depart"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-700 mb-1"
            >
              Depart date
            </label>
            <input
              id="depart"
              type="date"
              value={departDate}
              required
              onChange={(event) => {
                setDepartDate(event.currentTarget.value);
                setSearchError(null);
              }}
              className="w-full rounded-lg border-0 ring-1 ring-inset ring-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 shadow-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {tripType === "round-trip" && (
            <div className="group relative">
              <label
                htmlFor="return"
                className="block text-xs font-semibold uppercase tracking-wide text-gray-700 mb-1"
              >
                Return date
              </label>
              <input
                id="return"
                type="date"
                value={returnDate}
                min={departDate || undefined}
                required
                onChange={(event) => {
                  setReturnDate(event.currentTarget.value);
                  setSearchError(null);
                }}
                className="w-full rounded-lg border-0 ring-1 ring-inset ring-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 shadow-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
          <div className="md:col-span-4 flex justify-end pt-1">
            {searchError && (
              <p
                className="mr-auto self-center text-sm text-red-600"
                role="alert"
              >
                {searchError}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-7 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              Find flights
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};

export default Book;
