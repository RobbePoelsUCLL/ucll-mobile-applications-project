import type { Theme } from './Theme';

export interface Location {
  id: number;
  name: string;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  themes: Theme[];
}
