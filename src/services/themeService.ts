import { supabase } from '../lib/supabase';
import type { Theme } from '../types';

interface ThemeRow {
  id: number;
  name: string;
  description: string | null;
}

export async function getThemes(): Promise<Theme[]> {
  const { data, error } = await supabase
    .from('themes')
    .select('id, name, description')
    .order('name');

  if (error) throw new Error(error.message);
  if (data === null) throw new Error('Supabase returned no theme data.');

  return data.map((row: ThemeRow) => ({
    id: row.id,
    name: row.name,
    description: row.description,
  }));
}
