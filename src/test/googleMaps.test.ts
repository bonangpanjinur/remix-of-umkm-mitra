import { describe, expect, it } from 'vitest';
import { parseGoogleMapsCoordinates } from '@/lib/googleMaps';

describe('parseGoogleMapsCoordinates', () => {
  it('parses q query coordinates', () => {
    expect(parseGoogleMapsCoordinates('https://www.google.com/maps?q=-7.335184,108.221568'))
      .toEqual({ lat: -7.335184, lng: 108.221568 });
  });

  it('parses map viewport coordinates', () => {
    expect(parseGoogleMapsCoordinates('https://www.google.com/maps/@-7.335184,108.221568,17z'))
      .toEqual({ lat: -7.335184, lng: 108.221568 });
  });

  it('parses shared pin data coordinates', () => {
    expect(parseGoogleMapsCoordinates('https://www.google.com/maps/search/?api=1&query=place/data=!3d-7.335184!4d108.221568'))
      .toEqual({ lat: -7.335184, lng: 108.221568 });
  });

  it('parses encoded query coordinates', () => {
    expect(parseGoogleMapsCoordinates('https://maps.google.com/?ll=-7.335184%2C108.221568'))
      .toEqual({ lat: -7.335184, lng: 108.221568 });
  });

  it('does not treat unrelated URLs or out-of-range values as map coordinates', () => {
    expect(parseGoogleMapsCoordinates('https://example.com/maps?q=-7.335184,108.221568')).toBeNull();
    expect(parseGoogleMapsCoordinates('https://www.google.com/maps?q=120,108.221568')).toBeNull();
    expect(parseGoogleMapsCoordinates('https://maps.app.goo.gl/abc123')).toBeNull();
  });

  it('does not treat missing coordinates as 0,0', async () => {
    const { isValidCoordinates } = await import('@/lib/googleMaps');
    expect(isValidCoordinates({ lat: null, lng: null })).toBe(false);
  });
});
