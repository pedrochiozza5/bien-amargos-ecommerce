/**
 * Parser seguro para exportaciones KML de Google My Maps.
 * Lee sólo Placemark/Point. No interpreta polígonos o recorridos como lugares.
 * No descarga enlaces: esa decisión se toma en la ruta autenticada.
 */
export type KmlPoint = {
  name: string;
  latitude: number;
  longitude: number;
  description: string | null;
};

function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&#(x[0-9a-fA-F]+|\d+);/g, (_match, raw: string) => {
      const code = raw.startsWith('x') ? parseInt(raw.slice(1), 16) : Number(raw);
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function tagContents(input: string, name: string): string {
  const pattern = new RegExp(`<(?:(?:[\\w-]+):)?${name}\\b[^>]*>([\\s\\S]*?)<\\/(?:(?:[\\w-]+):)?${name}>`, 'i');
  return pattern.exec(input)?.[1] ?? '';
}

function descriptionText(xml: string): string | null {
  const cleaned = decodeEntities(xml)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 4000);
  return cleaned || null;
}

/** Returns an array of point pins, ignoring paths, geometries and invalid coords. */
export function parseKmlPoints(kml: string): KmlPoint[] {
  if (!/<(?:[\w-]+:)?kml\b/i.test(kml)) return [];
  const placemarks = [...kml.matchAll(/<(?:[\w-]+:)?Placemark\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?Placemark>/gi)];
  const result: KmlPoint[] = [];
  const seen = new Set<string>();
  for (const [index, match] of placemarks.entries()) {
    const point = tagContents(match[1], 'Point');
    if (!point) continue;
    const rawCoord = decodeEntities(tagContents(point, 'coordinates')).trim().split(/\s+/)[0];
    if (!rawCoord) continue;
    const coords = rawCoord.split(',').map(Number);
    if (coords.length < 2) continue;
    const [longitude, latitude] = coords;
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) continue;
    const name = (decodeEntities(tagContents(match[1], 'name')).trim() || `Matero ${index + 1}`).slice(0, 190);
    const dedupeKey = `${name.toLowerCase()}|${latitude.toFixed(6)}|${longitude.toFixed(6)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({ name, latitude, longitude, description: descriptionText(tagContents(match[1], 'description')) });
  }
  return result;
}

/** The uploaded 'network link' KML contains no points; resolves only its Google My Maps id. */
export function googleMyMapsNetworkId(kml: string): string | null {
  const linkBlock = tagContents(kml, 'NetworkLink');
  if (!linkBlock) return null;
  const href = decodeEntities(tagContents(linkBlock, 'href')).trim();
  try {
    const url = new URL(href);
    if (url.protocol !== 'https:' || !['www.google.com', 'google.com'].includes(url.hostname) || !url.pathname.startsWith('/maps/d/')) return null;
    const mid = url.searchParams.get('mid');
    return mid && /^[a-zA-Z0-9_-]{10,100}$/.test(mid) ? mid : null;
  } catch {
    return null;
  }
}
