/**
 * Type de localisation Alma, dérivé du suffixe des codes de localisation
 * (ex. `E-MONOGRAP`, `G-GFORMAT`...). Un type de localisation regroupe un ou
 * plusieurs types de cotes (voir `LOCATION_TYPE_BY_CALL_NUMBER_TYPE`) :
 *  - `monographies` accueille les lots, les corpus, les recueils statistiques D11
 *    et les études de population D12,
 *  - `boites` accueille les brochures et les tirés à part,
 *  - les autres types de localisation correspondent chacun à un seul type de cote.
 */
export type LocationType =
  | 'monographies'
  | 'grand_format'
  | 'cartes'
  | 'boites'
  | 'medias'
  | 'microformes'
  | 'periodiques';

export interface LocationTypeDefinition {
  value: LocationType;
  label: string;
  /** Sous-chaîne présente dans le code de localisation Alma pour ce type (ex. `MONOGRAP`). */
  codeSuffix: string;
}

export const LOCATION_TYPES: LocationTypeDefinition[] = [
  { value: 'monographies', label: 'Monographies (lots / corpus)', codeSuffix: 'MONOGRAP' },
  { value: 'grand_format', label: 'Grand format', codeSuffix: 'GFORMAT' },
  { value: 'cartes', label: 'Cartes', codeSuffix: 'CARTES' },
  { value: 'boites', label: 'Boîtes (brochures / tirés à part)', codeSuffix: 'BOITES' },
  { value: 'medias', label: 'Médias', codeSuffix: 'MEDIAS' },
  { value: 'microformes', label: 'Microformes', codeSuffix: 'MICROFOR' },
  { value: 'periodiques', label: 'Périodiques', codeSuffix: 'PERIOS' },
];

/**
 * Type de localisation attendu pour chaque `typeValue` retourné par `analyzeCallNumber`.
 */
const LOCATION_TYPE_BY_CALL_NUMBER_TYPE: Record<string, LocationType> = {
  'lot': 'monographies',
  'corpus': 'monographies',
  'recueil statistique': 'monographies',
  'étude de population': 'monographies',
  'grand format': 'grand_format',
  'carte': 'cartes',
  'brochure': 'boites',
  'tiré à part': 'boites',
  'média': 'medias',
  'microforme': 'microformes',
  'périodique': 'periodiques',
};

/**
 * Détermine le type de localisation attendu pour un type de cote donné
 * (`ExtractResult.typeValue`, ex. `"lot"`, `"grand format"`...).
 *
 * @param {string} callNumberTypeValue Le `typeValue` retourné par `analyzeCallNumber`.
 * @returns {LocationType | null} Le type de localisation correspondant, ou `null` si inconnu.
 */
export function locationTypeForCallNumberType(callNumberTypeValue: string): LocationType | null {
  return LOCATION_TYPE_BY_CALL_NUMBER_TYPE[callNumberTypeValue] ?? null;
}

/**
 * Détermine le type de localisation d'un code de localisation Alma, à partir de son suffixe
 * (ex. `"E-MONOGRAP"` -> `"monographies"`).
 *
 * @param {string} locationCode Le code de localisation Alma (852$c).
 * @returns {LocationType | null} Le type de localisation correspondant, ou `null` si inconnu.
 */
export function locationTypeForLocationCode(locationCode: string | null | undefined): LocationType | null {
  if (!locationCode) return null;
  const definition = LOCATION_TYPES.find(t => locationCode.includes(t.codeSuffix));
  return definition?.value ?? null;
}
