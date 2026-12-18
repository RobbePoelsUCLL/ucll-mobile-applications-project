import { supabase } from '../lib/supabase';

interface VisitRow {
  location_id: number;
}

export async function getVisitedLocationIds(): Promise<number[]> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw new Error(userError.message);
  if (user === null) throw new Error('An authenticated user is required to load visit history.');

  const { data, error } = await supabase
    .from('visits')
    .select('location_id')
    .eq('user_id', user.id);

  if (error) throw new Error(error.message);
  if (data === null) throw new Error('Supabase returned no visit data.');

  return data.map((row: VisitRow) => row.location_id);
}
