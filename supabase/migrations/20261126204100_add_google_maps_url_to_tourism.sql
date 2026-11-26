-- Keep the original Google Maps link so admins can review or reuse it when editing a destination.
ALTER TABLE public.tourism
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

COMMENT ON COLUMN public.tourism.google_maps_url IS
  'Original Google Maps URL entered by the village admin; coordinates are stored separately in location_lat/location_lng.';
