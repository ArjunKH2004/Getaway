import { supabase } from '../../lib/supabase';
import { uuidv4 } from '../../lib/uuid';

export interface PlaceSuggestion {
  placeId: string;
  primary: string;
  secondary: string;
}
export interface Place {
  placeId: string | null;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  photoUrl: string | null;
}

/** One Google Places session = typing + one details call (session pricing). */
export function newSessionToken(): string {
  return uuidv4();
}

export async function autocomplete(input: string, sessionToken: string, bias?: { lat: number; lng: number }): Promise<PlaceSuggestion[]> {
  const { data, error } = await supabase.functions.invoke('places-search', {
    body: { action: 'autocomplete', input, sessionToken, ...(bias ?? {}) },
  });
  if (error) throw error;
  return (data?.suggestions ?? []) as PlaceSuggestion[];
}

export async function placeDetails(placeId: string, sessionToken: string): Promise<Place> {
  const { data, error } = await supabase.functions.invoke('places-search', { body: { action: 'details', placeId, sessionToken } });
  if (error) throw error;
  return data.place as Place;
}
