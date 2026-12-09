"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import Destination from "@/components/Destination";
import DestinationData from "@/data/destinations.json";

interface Destination {
  id: number;
  name: string;
  airportCode: string;
  imageUrl: string;
}

const popularDestinations: Destination[] = DestinationData;
const FAVORITES_STORAGE_KEY = "contoso-air-favorite-destinations";
const FAVORITES_UPDATED_EVENT = "contoso-air-favorites-updated";
const FAVORITES_STORAGE_UNAVAILABLE = "__favorites_storage_unavailable__";

const getFavoritesSnapshot = () => {
  try {
    return (
      window.localStorage.getItem(FAVORITES_STORAGE_KEY) ??
      JSON.stringify([])
    );
  } catch {
    return FAVORITES_STORAGE_UNAVAILABLE;
  }
};

const getServerFavoritesSnapshot = () => JSON.stringify([]);

const subscribeToFavorites = (onStoreChange: () => void) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key === FAVORITES_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(FAVORITES_UPDATED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(FAVORITES_UPDATED_EVENT, onStoreChange);
  };
};

interface FavoriteToggleProps {
  destinationName: string;
  isFavorite: boolean;
  disabled: boolean;
  onToggle: () => void;
}

const FavoriteToggle = ({
  destinationName,
  isFavorite,
  disabled,
  onToggle,
}: FavoriteToggleProps) => (
  <button
    type="button"
    aria-label={
      isFavorite
        ? `Remove ${destinationName} from favorites`
        : `Save ${destinationName} to favorites`
    }
    aria-pressed={isFavorite}
    disabled={disabled}
    onClick={onToggle}
    className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-rose-600 shadow-md transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-wait disabled:opacity-70"
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill={isFavorite ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
    </svg>
  </button>
);

const PopularDestinations = () => {
  const [storageError, setStorageError] = useState<string | null>(null);
  const favoriteSnapshot = useSyncExternalStore(
    subscribeToFavorites,
    getFavoritesSnapshot,
    getServerFavoritesSnapshot,
  );
  const storageUnavailable =
    favoriteSnapshot === FAVORITES_STORAGE_UNAVAILABLE;
  let favoritesReadError = storageUnavailable;
  let favoriteIds: number[] = [];

  if (!storageUnavailable) {
    try {
      const parsed: unknown = JSON.parse(favoriteSnapshot);
      if (!Array.isArray(parsed)) {
        favoritesReadError = true;
      } else {
        const knownIds = new Set(popularDestinations.map(({ id }) => id));
        favoriteIds = [
          ...new Set(
            parsed.filter(
              (id: unknown): id is number =>
                typeof id === "number" &&
                Number.isInteger(id) &&
                knownIds.has(id),
            ),
          ),
        ];
      }
    } catch {
      favoritesReadError = true;
    }
  }

  const toggleFavorite = (destinationId: number) => {
    if (storageUnavailable) {
      setStorageError(
        "Favorites could not be saved. Check your browser storage settings and try again.",
      );
      return;
    }

    const updatedIds = favoriteIds.includes(destinationId)
      ? favoriteIds.filter((id) => id !== destinationId)
      : [...favoriteIds, destinationId];

    try {
      window.localStorage.setItem(
        FAVORITES_STORAGE_KEY,
        JSON.stringify(updatedIds),
      );
      window.dispatchEvent(new Event(FAVORITES_UPDATED_EVENT));
      setStorageError(null);
    } catch {
      setStorageError(
        "Favorites could not be saved. Check your browser storage settings and try again.",
      );
    }
  };

  const favoriteDestinations = popularDestinations.filter(({ id }) =>
    favoriteIds.includes(id),
  );
  const visibleStorageError =
    storageError ??
    (favoritesReadError
      ? "Saved favorites could not be read from browser storage."
      : null);

  return (
    <section className="w-full px-4 pt-12 md:pt-16 pb-4 md:pb-6 text-center">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight mb-3">
          Popular right now
        </h2>
        <p className="text-base sm:text-lg max-w-2xl mx-auto">
          Handpicked cities with great weather and better prices. Save your
          favorites to plan a trip later.
        </p>
        {visibleStorageError && (
          <p role="alert" className="mt-4 text-sm text-red-600">
            {visibleStorageError}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mt-10">
          {popularDestinations.map((destination) => (
            <div
              key={destination.id}
              className="rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow bg-white/70 dark:bg-gray-800/70 backdrop-blur border border-gray-200/60 dark:border-gray-700"
            >
              <div className="relative">
                <Destination
                  name={destination.name}
                  imageUrl={destination.imageUrl}
                  priority={destination.id === 1}
                />
                <FavoriteToggle
                  destinationName={destination.name}
                  isFavorite={favoriteIds.includes(destination.id)}
                  disabled={storageUnavailable}
                  onToggle={() => toggleFavorite(destination.id)}
                />
              </div>
            </div>
          ))}
        </div>
        <section
          aria-labelledby="favorite-destinations-heading"
          className="mt-12 text-left"
        >
          <h3
            id="favorite-destinations-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Your favorite destinations
          </h3>
          {favoriteDestinations.length === 0 ? (
            <p className="mt-3 text-gray-600">
              Save a destination with the heart button to keep it here.
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
              {favoriteDestinations.map((destination) => (
                <article
                  key={destination.id}
                  className="overflow-hidden rounded-lg border border-gray-200/60 bg-white/70 shadow-sm transition-shadow hover:shadow-md dark:border-gray-700 dark:bg-gray-800/70"
                >
                  <div className="relative">
                    <Destination
                      name={destination.name}
                      imageUrl={destination.imageUrl}
                    />
                    <FavoriteToggle
                      destinationName={destination.name}
                      isFavorite
                      disabled={storageUnavailable}
                      onToggle={() => toggleFavorite(destination.id)}
                    />
                  </div>
                  <div className="p-4">
                    <Link
                      href={`/book?to=${destination.airportCode}`}
                      aria-label={`Search flights to ${destination.name}`}
                      className="inline-flex items-center gap-2 rounded-md font-semibold text-blue-700 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300 dark:hover:text-blue-200"
                    >
                      Search flights to {destination.name}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  );
};

export default PopularDestinations;
