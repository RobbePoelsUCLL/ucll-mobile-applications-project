import type { Coordinates } from '../domain/locationSelection';

export interface WalkingRoute {
  coordinates: Coordinates[];
  distanceMeters: number;
  durationMilliseconds: number;
}
