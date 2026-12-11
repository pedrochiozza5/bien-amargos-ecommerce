/** Shared by Fastify and the Vite checkout; no environment or database dependencies. */
export const DELIVERY_ZONES_KEY = 'pickup_only_zones';
export const DEFAULT_PICKUP_ZONES = 'Buenos Aires | Mar de Ajó | 7109\nBuenos Aires | San Bernardo del Tuyú | 7111\nBuenos Aires | Costa Azul | 7112';
export const PROVINCES = ['Buenos Aires','Ciudad Autónoma de Buenos Aires','Catamarca','Chaco','Chubut','Córdoba','Corrientes','Entre Ríos','Formosa','Jujuy','La Pampa','La Rioja','Mendoza','Misiones','Neuquén','Río Negro','Salta','San Juan','San Luis','Santa Cruz','Santa Fe','Santiago del Estero','Tierra del Fuego','Tucumán'] as const;
export type Destination = { province: string; locality: string; postalCode: string };
export function normalizePlace(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
export function normalizePostalCode(value: string): string | null {
  const match = /^(?:[A-Z](\d{4})[A-Z]{3}|(\d{4}))$/.exec(value.trim().toUpperCase());
  return match?.[1] ?? match?.[2] ?? null;
}
function canonicalLocality(province: string, locality: string) {
  const normalized = normalizePlace(locality);
  if (normalizePlace(province) === 'buenos aires' && normalized === 'san bernardo') return 'san bernardo del tuyu';
  return normalized;
}
export function validDestination(value: Destination): boolean {
  return PROVINCES.some(p => normalizePlace(p) === normalizePlace(value.province))
    && normalizePlace(value.locality).length >= 2 && !!normalizePostalCode(value.postalCode);
}
export function parsePickupZones(raw: string = DEFAULT_PICKUP_ZONES): Destination[] {
  const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length > 40) throw new Error('Máximo 40 localidades de retiro.');
  return lines.map(line => {
    const parts = line.split('|').map(p => p.trim());
    const [province, locality, postalCode] = parts;
    if (parts.length !== 3 || !province || !locality || !postalCode || locality.length > 100 || !validDestination({province,locality,postalCode})) {
      throw new Error('Usá una localidad por línea: Provincia | Localidad | CP.');
    }
    return { province, locality, postalCode };
  });
}
/** Match locality even if its supplied CP is wrong. Shared CPs do not ban other towns. */
export function isPickupOnly(destination: Destination, zones: readonly Destination[]): boolean {
  return zones.some(zone => normalizePlace(zone.province) === normalizePlace(destination.province)
    && canonicalLocality(zone.province, zone.locality) === canonicalLocality(destination.province, destination.locality));
}
