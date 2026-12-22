import type { Coordinates } from '../../domain/locationSelection';

export interface CartoMapProps {
  center: Coordinates;
  currentPosition: Coordinates;
  checkpoint: Coordinates;
  onError?: (message: string) => void;
}
