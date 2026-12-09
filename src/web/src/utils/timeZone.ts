import AirportData from "@/data/airports.json";
import { Airport } from "@/types/flight";

const LOCAL_DATE_TIME_FORMATTER_OPTIONS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
};

export function getAirportTimeZone(
  airport: Pick<Airport, "code"> & Partial<Pick<Airport, "timeZone">>
) {
  const timeZone =
    airport.timeZone ??
    AirportData.find(({ code }) => code === airport.code)?.timeZone;
  if (!timeZone) {
    throw new RangeError(`No time zone configured for airport ${airport.code}`);
  }
  return timeZone;
}

function getLocalDateParts(value: string) {
  const date = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new RangeError(`Invalid local date: ${value}`);

  const [, year, month, day] = match.map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid local date: ${value}`);
  }
  return { year, month, day };
}

function getZonedParts(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    ...LOCAL_DATE_TIME_FORMATTER_OPTIONS,
    timeZone,
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(
    parts
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, Number(value)])
  );
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

export function localDateTimeToISO(
  dateValue: string,
  timeZone: string,
  hour = 7
) {
  const { year, month, day } = getLocalDateParts(dateValue);
  const desiredAsUTC = Date.UTC(year, month - 1, day, hour);
  let timestamp = desiredAsUTC;

  for (let attempt = 0; attempt < 4; attempt++) {
    const local = getZonedParts(timestamp, timeZone);
    const localAsUTC = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second
    );
    const adjustment = desiredAsUTC - localAsUTC;
    if (adjustment === 0) return new Date(timestamp).toISOString();
    timestamp += adjustment;
  }

  throw new RangeError(
    `Could not resolve ${dateValue} ${String(hour).padStart(2, "0")}:00 in ${timeZone}`
  );
}

export function formatAirportTime(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

export function formatAirportDate(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

export function getLocalDayOffset(
  departureISO: string,
  departureTimeZone: string,
  arrivalISO: string,
  arrivalTimeZone: string
) {
  const dateInTimeZone = (iso: string, timeZone: string) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(iso));
    const values = Object.fromEntries(
      parts
        .filter(({ type }) => type !== "literal")
        .map(({ type, value }) => [type, value])
    );
    return getLocalDateParts(
      `${values.year}-${values.month}-${values.day}`
    );
  };
  const departure = dateInTimeZone(departureISO, departureTimeZone);
  const arrival = dateInTimeZone(arrivalISO, arrivalTimeZone);
  return (
    (Date.UTC(arrival.year, arrival.month - 1, arrival.day) -
      Date.UTC(departure.year, departure.month - 1, departure.day)) /
    86_400_000
  );
}

export function formatBoardingDateTime(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  })
    .format(new Date(iso))
    .replace(",", "")
    .toUpperCase();
}
