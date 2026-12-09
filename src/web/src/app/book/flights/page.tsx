"use client";
import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useBooking } from "@/components/BookingProvider";
import Flights from "@/components/Flights";
import AirportData from "@/data/airports.json";
import { Airport } from "@/types/flight";
import {
  minutesToDuration,
  generateMockFlights,
} from "@/utils/mockFlightGenerator";

const FlightPage = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const {
    selectFlights,
    setPassengers,
    passengers: ctxPassengers,
  } = useBooking();

  const fromCode = searchParams.get("fromCode");
  const toCode = searchParams.get("toCode");
  const passengersParam = searchParams.get("passengers") || "1";
  const dpa = searchParams.get("dpa"); // outbound depart
  const dpb = searchParams.get("dpb"); // return depart (if round trip)
  const passengers = Number(passengersParam) || 1;

  if (ctxPassengers !== passengers) setPassengers(passengers);

  const { fromAirport, toAirport } = useMemo(() => {
    return {
      fromAirport: AirportData.find((a) => a.code === fromCode) as
        | Airport
        | undefined,
      toAirport: AirportData.find((a) => a.code === toCode) as
        | Airport
        | undefined,
    };
  }, [fromCode, toCode]);

  const { outbound, inbound } = useMemo(() => {
    if (!fromAirport || !toAirport || !dpa)
      return { outbound: [], inbound: [] };
    return generateMockFlights({
      from: fromAirport,
      to: toAirport,
      departISO: dpa,
      returnISO: dpb,
    });
  }, [fromAirport, toAirport, dpa, dpb]);

  const changeDepartureDate = (date: string) => {
    if (!dpa) return;

    const currentDeparture = new Date(dpa);
    if (Number.isNaN(currentDeparture.getTime())) return;

    const [year, month, day] = date.split("-").map(Number);
    const previousDay = Date.UTC(
      currentDeparture.getUTCFullYear(),
      currentDeparture.getUTCMonth(),
      currentDeparture.getUTCDate()
    );
    const selectedDay = Date.UTC(year, month - 1, day);
    const dayDifference = Math.round(
      (selectedDay - previousDay) / (24 * 60 * 60 * 1000)
    );

    currentDeparture.setUTCFullYear(year, month - 1, day);
    const params = new URLSearchParams(searchParams.toString());
    params.set("dpa", currentDeparture.toISOString());

    if (dpb) {
      const currentReturn = new Date(dpb);
      if (!Number.isNaN(currentReturn.getTime())) {
        currentReturn.setUTCDate(currentReturn.getUTCDate() + dayDifference);
        params.set("dpb", currentReturn.toISOString());
      }
    }

    params.delete("outboundId");
    params.delete("inboundId");
    router.push(`/book/flights?${params.toString()}`);
  };

  if (!fromCode || !toCode || !dpa || !fromAirport || !toAirport) {
    return (
      <p className="p-6 text-sm text-red-600">
        Missing or invalid flight search parameters.
      </p>
    );
  }

  return (
    <Flights
      key={`${dpa}|${dpb || ""}`}
      outbound={outbound}
      inbound={inbound}
      departureDate={dpa}
      passengers={passengers}
      fromAirport={fromAirport}
      toAirport={toAirport}
      formatDuration={(mins) => minutesToDuration(mins)}
      onDepartureDateChange={changeDepartureDate}
      onComplete={({ outbound: o, inbound: i }) => {
        selectFlights(o, i || null);
        const params = new URLSearchParams(searchParams.toString());
        params.set("outboundId", o.id);
        if (i) params.set("inboundId", i.id);
        else params.delete("inboundId");
        router.push(`/book/purchase?${params.toString()}`);
      }}
    />
  );
};

export default FlightPage;
