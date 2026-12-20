import type { Coordinates } from '../../domain/locationSelection';

export interface CartoMapProps {
  center: Coordinates;
  currentPosition: Coordinates;
  onError?: (message: string) => void;
}
