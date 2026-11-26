ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

COMMENT ON COLUMN public.merchants.google_maps_url IS
  'Original Google Maps URL entered for the merchant; coordinates are stored separately in location_lat/location_lng.';
