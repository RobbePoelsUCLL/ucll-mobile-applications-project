import type { Location } from '../types';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface LocationSelectionCriteria {
  startingPoint: Coordinates;
  maxDistanceKm: number;
  selectedThemeIds: readonly number[];
  visitedLocationIds: readonly number[];
}

const EARTH_RADIUS_KM = 6371.0088;

function isValidCoordinates(coordinates: Coordinates): boolean {
  return (
    Number.isFinite(coordinates.latitude) &&
    coordinates.latitude >= -90 &&
    coordinates.latitude <= 90 &&
    Number.isFinite(coordinates.longitude) &&
    coordinates.longitude >= -180 &&
    coordinates.longitude <= 180
  );
}

function validateCriteria(criteria: LocationSelectionCriteria): void {
  if (!isValidCoordinates(criteria.startingPoint)) {
    throw new RangeError('Starting point must contain valid latitude and longitude values.');
  }

  if (!Number.isFinite(criteria.maxDistanceKm) || criteria.maxDistanceKm < 0) {
    throw new RangeError('Maximum distance must be a non-negative number.');
  }
}

export function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  if (!isValidCoordinates(from) || !isValidCoordinates(to)) {
    throw new RangeError('Coordinates must contain valid latitude and longitude values.');
  }

  const toRadians = (degrees: number) => degrees * (Math.PI / 180);
  const latitudeDifference = toRadians(to.latitude - from.latitude);
  const longitudeDifference = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);

  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;
  const boundedHaversine = Math.min(1, Math.max(0, haversine));

  return (
    2 *
    EARTH_RADIUS_KM *
    Math.atan2(Math.sqrt(boundedHaversine), Math.sqrt(1 - boundedHaversine))
  );
}

export function filterEligibleLocations(
  locations: readonly Location[],
  criteria: LocationSelectionCriteria,
): Location[] {
  validateCriteria(criteria);

  if (criteria.selectedThemeIds.length === 0) {
    return [];
  }

  const selectedThemeIds = new Set(criteria.selectedThemeIds);
  const visitedLocationIds = new Set(criteria.visitedLocationIds);

  return locations.filter((location) => {
    if (
      visitedLocationIds.has(location.id) ||
      location.latitude === null ||
      location.longitude === null
    ) {
      return false;
    }

    if (
      !Number.isFinite(location.latitude) ||
      location.latitude < -90 ||
      location.latitude > 90 ||
      !Number.isFinite(location.longitude) ||
      location.longitude < -180 ||
      location.longitude > 180
    ) {
      return false;
    }

    const matchesTheme = location.themes.some((theme) => selectedThemeIds.has(theme.id));
    if (!matchesTheme) {
      return false;
    }

    return (
      calculateDistanceKm(criteria.startingPoint, {
        latitude: location.latitude,
        longitude: location.longitude,
      }) <= criteria.maxDistanceKm
    );
  });
}

export function selectRandomLocation(
  locations: readonly Location[],
  criteria: LocationSelectionCriteria,
  random: () => number = Math.random,
): Location | null {
  const eligibleLocations = filterEligibleLocations(locations, criteria);
  if (eligibleLocations.length === 0) {
    return null;
  }

  const randomValue = random();
  if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue >= 1) {
    throw new RangeError('Random value must be greater than or equal to 0 and less than 1.');
  }

  return eligibleLocations[Math.floor(randomValue * eligibleLocations.length)];
}
