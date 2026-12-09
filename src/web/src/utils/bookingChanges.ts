export const CHANGE_FEE_PER_PASSENGER_CENTS = 3500;

export interface FareChangeQuote {
  fareDifferenceCents: number;
  changeFeeCents: number;
  amountDueCents: number;
  creditCents: number;
  totalAfterChangeCents: number;
}

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new RangeError("Fare amounts must be finite numbers.");
  }
  return Math.round(amount * 100);
}

export function fromCents(amount: number): number {
  return amount / 100;
}

export function calculateFareChange(args: {
  previousFare: number;
  replacementFare: number;
  passengers: number;
  currentTotal: number;
}): FareChangeQuote {
  const { previousFare, replacementFare, passengers, currentTotal } = args;
  if (!Number.isInteger(passengers) || passengers < 1) {
    throw new RangeError("Passenger count must be a positive whole number.");
  }

  const fareDifferenceCents =
    (toCents(replacementFare) - toCents(previousFare)) * passengers;
  const changeFeeCents = CHANGE_FEE_PER_PASSENGER_CENTS * passengers;
  const adjustmentCents = fareDifferenceCents + changeFeeCents;

  return {
    fareDifferenceCents,
    changeFeeCents,
    amountDueCents: Math.max(adjustmentCents, 0),
    creditCents: Math.max(-adjustmentCents, 0),
    totalAfterChangeCents: toCents(currentTotal) + adjustmentCents,
  };
}
