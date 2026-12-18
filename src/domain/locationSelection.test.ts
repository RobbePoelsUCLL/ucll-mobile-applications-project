import { describe, expect, it } from 'vitest';
import type { Location, Theme } from '../types';
import {
  calculateDistanceKm,
  filterEligibleLocations,
  selectRandomLocation,
  type LocationSelectionCriteria,
} from './locationSelection';

const themeA: Theme = { id: 1, name: 'Nature', description: null };
const themeB: Theme = { id: 2, name: 'History', description: null };
const startingPoint = { latitude: 50.85, longitude: 4.35 };

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: 'Park',
    description: null,
    latitude: startingPoint.latitude,
    longitude: startingPoint.longitude,
    themes: [themeA],
    ...overrides,
  };
}

function createCriteria(
  overrides: Partial<LocationSelectionCriteria> = {},
): LocationSelectionCriteria {
  return {
    startingPoint,
    maxDistanceKm: 5,
    selectedThemeIds: [themeA.id],
    visitedLocationIds: [],
    ...overrides,
  };
}

describe('calculateDistanceKm', () => {
  it('calculates great-circle distance in kilometers', () => {
    expect(
      calculateDistanceKm(
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
      ),
    ).toBeCloseTo(111.195, 2);
  });
});

describe('filterEligibleLocations', () => {
  it('matches any selected theme and excludes visited locations', () => {
    const matchesSecondTheme = createLocation({ id: 2, themes: [themeB] });
    const visited = createLocation({ id: 3, themes: [themeB] });

    const result = filterEligibleLocations(
      [createLocation(), matchesSecondTheme, visited],
      createCriteria({
        selectedThemeIds: [themeA.id, themeB.id],
        visitedLocationIds: [visited.id],
      }),
    );

    expect(result).toEqual([createLocation(), matchesSecondTheme]);
  });

  it('excludes locations outside the radius and without coordinates', () => {
    const insideRadius = createLocation({ id: 2, longitude: startingPoint.longitude + 0.01 });
    const outsideRadius = createLocation({ id: 3, longitude: startingPoint.longitude + 0.1 });
    const missingLatitude = createLocation({ id: 4, latitude: null });
    const missingLongitude = createLocation({ id: 5, longitude: null });

    const result = filterEligibleLocations(
      [insideRadius, outsideRadius, missingLatitude, missingLongitude],
      createCriteria({ maxDistanceKm: 2 }),
    );

    expect(result).toEqual([insideRadius]);
  });

  it('includes locations exactly on the radius boundary', () => {
    const boundaryCoordinates = {
      latitude: startingPoint.latitude,
      longitude: startingPoint.longitude + 0.01,
    };
    const boundaryLocation = createLocation({
      ...boundaryCoordinates,
    });
    const boundaryDistance = calculateDistanceKm(startingPoint, boundaryCoordinates);

    expect(
      filterEligibleLocations(
        [boundaryLocation],
        createCriteria({ maxDistanceKm: boundaryDistance }),
      ),
    ).toEqual([boundaryLocation]);
  });

  it('returns no matches when no themes are selected', () => {
    expect(
      filterEligibleLocations([createLocation()], createCriteria({ selectedThemeIds: [] })),
    ).toEqual([]);
  });

  it('rejects invalid selection criteria', () => {
    expect(() =>
      filterEligibleLocations(
        [createLocation()],
        createCriteria({ maxDistanceKm: -1 }),
      ),
    ).toThrow(RangeError);
    expect(() =>
      filterEligibleLocations(
        [createLocation()],
        createCriteria({ startingPoint: { latitude: 91, longitude: 4 } }),
      ),
    ).toThrow(RangeError);
  });
});

describe('selectRandomLocation', () => {
  it('selects from the eligible locations using the supplied random value', () => {
    const first = createLocation({ id: 1 });
    const second = createLocation({ id: 2 });

    expect(selectRandomLocation([first, second], createCriteria(), () => 0.75)).toBe(second);
  });

  it('returns null when no location matches', () => {
    expect(
      selectRandomLocation(
        [createLocation()],
        createCriteria({ selectedThemeIds: [themeB.id] }),
        () => 0,
      ),
    ).toBeNull();
  });

  it('rejects a random value outside the expected range', () => {
    expect(() =>
      selectRandomLocation([createLocation()], createCriteria(), () => 1),
    ).toThrow(RangeError);
  });
});
