import type { Coordinates } from './locationSelection';
import { calculateDistanceKm } from './locationSelection';
import type { RouteCheckpoint } from '../types';

export const DEFAULT_CHECKPOINT_SPACING_METERS = 300;
export const DEFAULT_CHECKPOINT_ARRIVAL_RADIUS_METERS = 25;
export const DEFAULT_OFF_ROUTE_THRESHOLD_METERS = 75;
const EARTH_RADIUS_METERS = 6_371_000;

function isValidCoordinates(coordinate: Coordinates): boolean {
  return (
    Number.isFinite(coordinate.latitude) &&
    coordinate.latitude >= -90 &&
    coordinate.latitude <= 90 &&
    Number.isFinite(coordinate.longitude) &&
    coordinate.longitude >= -180 &&
    coordinate.longitude <= 180
  );
}

function distanceMeters(from: Coordinates, to: Coordinates): number {
  return calculateDistanceKm(from, to) * 1000;
}

export function distanceToRouteMeters(
  position: Coordinates,
  routeCoordinates: readonly Coordinates[],
): number {
  if (
    !isValidCoordinates(position) ||
    routeCoordinates.length < 2 ||
    !routeCoordinates.every(isValidCoordinates)
  ) {
    throw new RangeError('A position and route with at least two valid coordinates are required.');
  }

  const radiansPerDegree = Math.PI / 180;
  const metersPerDegreeLatitude = EARTH_RADIUS_METERS * radiansPerDegree;
  const metersPerDegreeLongitude =
    metersPerDegreeLatitude * Math.cos(position.latitude * radiansPerDegree);
  let closestDistanceSquared = Number.POSITIVE_INFINITY;

  for (let index = 1; index < routeCoordinates.length; index += 1) {
    const segmentStart = routeCoordinates[index - 1];
    const segmentEnd = routeCoordinates[index];
    const startX = (segmentStart.longitude - position.longitude) * metersPerDegreeLongitude;
    const startY = (segmentStart.latitude - position.latitude) * metersPerDegreeLatitude;
    const endX = (segmentEnd.longitude - position.longitude) * metersPerDegreeLongitude;
    const endY = (segmentEnd.latitude - position.latitude) * metersPerDegreeLatitude;
    const segmentX = endX - startX;
    const segmentY = endY - startY;
    const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;
    const projection =
      segmentLengthSquared === 0
        ? 0
        : Math.max(
            0,
            Math.min(
              1,
              -(startX * segmentX + startY * segmentY) / segmentLengthSquared,
            ),
          );
    const closestX = startX + projection * segmentX;
    const closestY = startY + projection * segmentY;
    closestDistanceSquared = Math.min(
      closestDistanceSquared,
      closestX * closestX + closestY * closestY,
    );
  }

  return Math.sqrt(closestDistanceSquared);
}

export function isWithinCheckpointRadius(
  currentPosition: Coordinates,
  checkpoint: Coordinates,
  radiusMeters = DEFAULT_CHECKPOINT_ARRIVAL_RADIUS_METERS,
): boolean {
  if (!Number.isFinite(radiusMeters) || radiusMeters < 0) {
    throw new RangeError('Checkpoint arrival radius must be a non-negative number.');
  }

  if (!isValidCoordinates(currentPosition) || !isValidCoordinates(checkpoint)) {
    throw new RangeError('Checkpoint and current position must be valid coordinates.');
  }

  return distanceMeters(currentPosition, checkpoint) <= radiusMeters;
}

function interpolate(from: Coordinates, to: Coordinates, fraction: number): Coordinates {
  return {
    latitude: from.latitude + (to.latitude - from.latitude) * fraction,
    longitude: from.longitude + (to.longitude - from.longitude) * fraction,
  };
}

export function generateRouteCheckpoints(
  routeCoordinates: readonly Coordinates[],
  spacingMeters = DEFAULT_CHECKPOINT_SPACING_METERS,
): RouteCheckpoint[] {
  if (!Number.isFinite(spacingMeters) || spacingMeters <= 0) {
    throw new RangeError('Checkpoint spacing must be a positive number.');
  }

  if (routeCoordinates.length < 2 || !routeCoordinates.every(isValidCoordinates)) {
    throw new RangeError('A route must have at least two valid coordinates.');
  }

  const checkpoints: RouteCheckpoint[] = [];
  let distanceAlongRoute = 0;
  let nextCheckpointDistance = spacingMeters;

  for (let index = 1; index < routeCoordinates.length; index += 1) {
    const segmentStart = routeCoordinates[index - 1];
    const segmentEnd = routeCoordinates[index];
    const segmentLength = distanceMeters(segmentStart, segmentEnd);

    if (segmentLength === 0) continue;

    while (nextCheckpointDistance <= distanceAlongRoute + segmentLength) {
      const segmentDistance = nextCheckpointDistance - distanceAlongRoute;
      checkpoints.push({
        coordinate: interpolate(segmentStart, segmentEnd, segmentDistance / segmentLength),
        distanceFromStartMeters: nextCheckpointDistance,
      });
      nextCheckpointDistance += spacingMeters;
    }

    distanceAlongRoute += segmentLength;
  }

  const destination = routeCoordinates[routeCoordinates.length - 1];
  const lastCheckpoint = checkpoints[checkpoints.length - 1];

  if (
    lastCheckpoint === undefined ||
    distanceAlongRoute - lastCheckpoint.distanceFromStartMeters > 0.01
  ) {
    checkpoints.push({
      coordinate: destination,
      distanceFromStartMeters: distanceAlongRoute,
    });
  }

  if (distanceAlongRoute === 0) {
    throw new RangeError('Route coordinates must span a non-zero distance.');
  }

  return checkpoints;
}
