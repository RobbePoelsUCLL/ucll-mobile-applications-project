import type { Coordinates } from '../domain/locationSelection';

export interface RouteCheckpoint {
  coordinate: Coordinates;
  distanceFromStartMeters: number;
}
