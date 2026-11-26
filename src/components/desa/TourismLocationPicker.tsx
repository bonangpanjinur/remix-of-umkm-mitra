import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Link2, Loader2, LocateFixed, MapPin } from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  formatCoordinates,
  isValidCoordinates,
  parseGoogleMapsCoordinates,
  type Coordinates,
} from '@/lib/googleMaps';

// Fix Leaflet's default marker asset lookup when bundled by Vite.
delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface TourismLocationPickerProps {
  value: Coordinates | null;
  googleMapsUrl: string;
  onChange: (location: Coordinates | null) => void;
  onGoogleMapsUrlChange: (url: string) => void;
  disabled?: boolean;
  height?: string;
}

function MapClickHandler({
  disabled,
  onLocationSelect,
}: {
  disabled?: boolean;
  onLocationSelect: (location: Coordinates) => void;
}) {
  useMapEvents({
    click(event) {
      if (!disabled) {
        onLocationSelect({ lat: event.latlng.lat, lng: event.latlng.lng });
      }
    },
  });
  return null;
}

function MapUpdater({ value }: { value: Coordinates | null }) {
  const map = useMap();

  useEffect(() => {
    if (value) {
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15), { animate: true });
    }
  }, [map, value]);

  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 0);
    return () => window.clearTimeout(timer);
  }, [map]);

  return null;
}

export function TourismLocationPicker({
  value,
  googleMapsUrl,
  onChange,
  onGoogleMapsUrlChange,
  disabled = false,
  height = '230px',
}: TourismLocationPickerProps) {
  const [latitude, setLatitude] = useState(value ? String(value.lat) : '');
  const [longitude, setLongitude] = useState(value ? String(value.lng) : '');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [urlMessage, setUrlMessage] = useState<string | null>(null);
  const [urlMessageType, setUrlMessageType] = useState<'success' | 'warning'>('success');

  useEffect(() => {
    setLatitude(value ? String(value.lat) : '');
    setLongitude(value ? String(value.lng) : '');
  }, [value]);

  const selectLocation = useCallback((location: Coordinates) => {
    if (!isValidCoordinates(location)) return;
    setLatitude(String(location.lat));
    setLongitude(String(location.lng));
    onChange(location);
  }, [onChange]);

  const extractCoordinates = useCallback((url: string) => {
    const coordinates = parseGoogleMapsCoordinates(url);
    if (coordinates) {
      selectLocation(coordinates);
      setUrlMessage(`Titik ditemukan: ${formatCoordinates(coordinates)}`);
      setUrlMessageType('success');
      return coordinates;
    }

    if (url.trim()) {
      setUrlMessage('Koordinat belum terbaca. Gunakan URL lengkap dari Google Maps atau masukkan titik secara manual.');
      setUrlMessageType('warning');
    } else {
      setUrlMessage(null);
    }
    return null;
  }, [selectLocation]);

  const handleUrlChange = (url: string) => {
    onGoogleMapsUrlChange(url);
    if (!url.trim()) {
      setUrlMessage(null);
      return;
    }

    // Pasting a supported URL fills the coordinates immediately; the button remains
    // available for users who prefer an explicit action.
    extractCoordinates(url);
  };

  const handleCoordinateChange = (axis: 'lat' | 'lng', nextValue: string) => {
    if (axis === 'lat') setLatitude(nextValue);
    else setLongitude(nextValue);

    const otherValue = axis === 'lat' ? longitude : latitude;
    if (!nextValue.trim() || !otherValue.trim()) {
      onChange(null);
      return;
    }

    const location = axis === 'lat'
      ? { lat: Number(nextValue), lng: Number(otherValue) }
      : { lat: Number(otherValue), lng: Number(nextValue) };

    if (isValidCoordinates(location)) onChange(location);
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setUrlMessage('Browser ini tidak mendukung GPS.');
      setUrlMessageType('warning');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        selectLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        setUrlMessage('Koordinat berhasil diambil dari GPS perangkat.');
        setUrlMessageType('success');
        setGpsLoading(false);
      },
      () => {
        setUrlMessage('GPS tidak dapat digunakan. Izinkan akses lokasi atau pilih titik di peta.');
        setUrlMessageType('warning');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const defaultCenter: Coordinates = { lat: -7.3274, lng: 108.2207 };
  const mapCenter = value || defaultCenter;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Label className="flex items-center gap-2 text-sm font-semibold">
            <MapPin className="h-4 w-4 text-primary" />
            Titik lokasi destinasi
          </Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Tempel URL Google Maps untuk mengisi titik otomatis, atau klik peta/GPS.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleGetCurrentLocation}
          disabled={disabled || gpsLoading}
          className="shrink-0"
        >
          {gpsLoading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <LocateFixed className="mr-1.5 h-4 w-4" />}
          Gunakan GPS saya
        </Button>
      </div>

      <div className="space-y-2">
        <Label htmlFor="tourism-google-maps-url" className="text-xs font-medium">URL Google Maps</Label>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              id="tourism-google-maps-url"
              value={googleMapsUrl}
              onChange={(event) => handleUrlChange(event.target.value)}
              placeholder="https://www.google.com/maps/@-7.33,108.22,17z"
              disabled={disabled}
              className="pl-9"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => extractCoordinates(googleMapsUrl)}
            disabled={disabled || !googleMapsUrl.trim()}
          >
            Ambil titik
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Google Maps → pilih lokasi → <strong>Bagikan</strong> → <strong>Salin link</strong>. Link pendek `maps.app.goo.gl` kadang tidak memuat koordinat; gunakan link lengkap atau input manual.
        </p>
        {urlMessage && (
          <p className={`flex items-start gap-1.5 text-xs ${urlMessageType === 'success' ? 'text-emerald-600' : 'text-amber-600'}`}>
            {urlMessageType === 'success' ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
            {urlMessage}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="tourism-latitude" className="text-xs">Latitude</Label>
          <Input
            id="tourism-latitude"
            inputMode="decimal"
            value={latitude}
            onChange={(event) => handleCoordinateChange('lat', event.target.value)}
            placeholder="-7.335184"
            disabled={disabled}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tourism-longitude" className="text-xs">Longitude</Label>
          <Input
            id="tourism-longitude"
            inputMode="decimal"
            value={longitude}
            onChange={(event) => handleCoordinateChange('lng', event.target.value)}
            placeholder="108.221568"
            disabled={disabled}
          />
        </div>
      </div>

      <div
        className="relative overflow-hidden rounded-lg border border-border bg-muted"
        style={{ height, width: '100%' }}
      >
        <MapContainer
          center={[mapCenter.lat, mapCenter.lng]}
          zoom={14}
          scrollWheelZoom
          style={{ height: '100%', width: '100%' }}
          attributionControl
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler disabled={disabled} onLocationSelect={selectLocation} />
          <MapUpdater value={value} />
          {value && <Marker position={[value.lat, value.lng]} />}
        </MapContainer>
        <div className="pointer-events-none absolute left-2 top-2 z-[400] rounded-md bg-background/90 px-2 py-1 text-[11px] text-muted-foreground shadow-sm">
          Klik peta untuk memindahkan pin
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/40 p-2 text-xs sm:flex-row sm:items-center sm:justify-between">
        {value ? (
          <span className="font-mono text-primary">Titik tersimpan: {formatCoordinates(value)}</span>
        ) : (
          <span className="text-muted-foreground">Belum ada titik lokasi</span>
        )}
        {googleMapsUrl.trim() && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 self-start px-2 sm:self-auto"
            onClick={() => window.open(googleMapsUrl, '_blank', 'noopener,noreferrer')}
          >
            <ExternalLink className="mr-1 h-3.5 w-3.5" />
            Buka link
          </Button>
        )}
      </div>
    </div>
  );
}
