import { supabase } from '../lib/supabase';
import type { Location, Theme } from '../types';

interface LocationRow {
  id: number;
  name: string;
  description: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  themes: Theme[] | null;
}

function mapCoordinate(value: number | string | null): number | null {
  if (value === null) return null;
  const numberValue = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

export async function getLocationsWithThemes(): Promise<Location[]> {
  const { data, error } = await supabase
    .from('locations')
    .select('id, name, description, latitude, longitude, themes(id, name, description)')
    .order('name');

  if (error) throw new Error(error.message);
  if (data === null) throw new Error('Supabase returned no location data.');

  return data.map((row: LocationRow) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    latitude: mapCoordinate(row.latitude),
    longitude: mapCoordinate(row.longitude),
    themes: row.themes ?? [],
  }));
}
