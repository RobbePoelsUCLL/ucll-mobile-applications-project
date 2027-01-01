import { describe, expect, it } from 'vitest';
import { calculateDistanceKm, type Coordinates } from './locationSelection';
import {
  DEFAULT_CHECKPOINT_SPACING_METERS,
  distanceToRouteMeters,
  generateRouteCheckpoints,
  isWithinCheckpointRadius,
} from './routeCheckpoints';

const start: Coordinates = { latitude: 50.85, longitude: 4.35 };
const middle: Coordinates = { latitude: 50.851, longitude: 4.351 };
const end: Coordinates = { latitude: 50.852, longitude: 4.352 };

describe('generateRouteCheckpoints', () => {
  it('creates ordered checkpoints at the requested spacing and includes the destination', () => {
    const checkpoints = generateRouteCheckpoints([start, middle, end], 100);

    expect(checkpoints.length).toBeGreaterThan(2);
    expect(checkpoints[0].distanceFromStartMeters).toBe(100);
    expect(checkpoints[1].distanceFromStartMeters).toBe(200);
    expect(checkpoints.at(-1)?.coordinate).toEqual(end);
    expect(checkpoints.at(-1)?.distanceFromStartMeters).toBeCloseTo(
      calculateDistanceKm(start, end) * 1000,
      1,
    );
    expect(checkpoints.every((checkpoint, index) =>
      index === 0 ||
      checkpoint.distanceFromStartMeters > checkpoints[index - 1].distanceFromStartMeters,
    )).toBe(true);
  });

  describe('isWithinCheckpointRadius', () => {
    it('uses the default radius to distinguish nearby and distant positions', () => {
      const nearby = {
        latitude: start.latitude + 20 / 111_195,
        longitude: start.longitude,
      };
      const outsideRadius = {
        latitude: start.latitude + 30 / 111_195,
        longitude: start.longitude,
      };

      expect(isWithinCheckpointRadius(start, nearby)).toBe(true);
      expect(isWithinCheckpointRadius(start, outsideRadius)).toBe(false);
      expect(isWithinCheckpointRadius(start, nearby, 15)).toBe(false);
    });

    it('rejects invalid radius or coordinates', () => {
      expect(() => isWithinCheckpointRadius(start, end, -1)).toThrow(RangeError);
      expect(() =>
        isWithinCheckpointRadius(start, { latitude: 91, longitude: 4 }),
      ).toThrow(RangeError);
    });
  });

  describe('distanceToRouteMeters', () => {
    it('measures distance to the nearest point along route segments', () => {
      const route = [start, end];
      const onRoute = { latitude: 50.851, longitude: 4.351 };
      const offRoute = { latitude: 50.851, longitude: 4.353 };

      expect(distanceToRouteMeters(onRoute, route)).toBeLessThan(1);
      expect(distanceToRouteMeters(offRoute, route)).toBeGreaterThan(100);
    });

    it('rejects invalid positions and routes', () => {
      expect(() => distanceToRouteMeters({ latitude: 95, longitude: 4 }, [start, end]))
        .toThrow(RangeError);
      expect(() => distanceToRouteMeters(start, [start])).toThrow(RangeError);
    });
  });

  it('creates one destination checkpoint for a route shorter than the spacing', () => {
    const checkpoints = generateRouteCheckpoints([start, middle], DEFAULT_CHECKPOINT_SPACING_METERS);

    expect(checkpoints).toHaveLength(1);
    expect(checkpoints[0].coordinate).toEqual(middle);
  });

  it('does not duplicate the destination when it falls exactly on the spacing interval', () => {
    const oneIntervalRoute = [start, { latitude: start.latitude, longitude: start.longitude + 0.0027 }];
    const routeLengthMeters = calculateDistanceKm(start, oneIntervalRoute[1]) * 1000;

    const checkpoints = generateRouteCheckpoints(oneIntervalRoute, routeLengthMeters);

    expect(checkpoints).toHaveLength(1);
    expect(checkpoints[0].coordinate).toEqual(oneIntervalRoute[1]);
  });

  it('skips repeated coordinates in route geometry', () => {
    const checkpoints = generateRouteCheckpoints([start, start, middle, middle], 300);

    expect(checkpoints.at(-1)?.coordinate).toEqual(middle);
    expect(checkpoints.every((checkpoint) => Number.isFinite(checkpoint.distanceFromStartMeters)))
      .toBe(true);
  });

  it('rejects invalid spacing and malformed routes', () => {
    expect(() => generateRouteCheckpoints([start, end], 0)).toThrow(RangeError);
    expect(() => generateRouteCheckpoints([start])).toThrow(RangeError);
    expect(() =>
      generateRouteCheckpoints([start, { latitude: 95, longitude: 4 }]),
    ).toThrow(RangeError);
    expect(() => generateRouteCheckpoints([start, start])).toThrow(RangeError);
  });
});
