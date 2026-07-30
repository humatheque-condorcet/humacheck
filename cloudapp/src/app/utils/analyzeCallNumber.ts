import { CallNumberFamily, ExtractResult } from "../models/extract-result";

/**
 * Définition d'un motif de cote reconnu : le premier groupe capturant du
 * regex doit correspondre à la partie de la cote à utiliser comme `mainPart`.
 */
interface CallNumberPattern {
  regex: RegExp;
  family: CallNumberFamily;
  typeValue: string;
}

/**
 * Motifs de cotes, dérivés de `regex_cotes.md`.
 *
 * Les variantes "implantation automatique" et "implantation manuelle" d'un
 * même type sont fusionnées dans un seul motif (même `mainPart`/`typeValue`),
 * afin de reconnaître aussi bien les cotes saisies manuellement que celles
 * générées automatiquement par le système.
 *
 * Seules les familles `lot` et `corpus` sont vérifiées dans Plac (voir
 * `PlacService`) : les autres types sont reconnus pour la validation de
 * forme, mais ne déclenchent pas d'appel à Plac.
 */
const PATTERNS: CallNumberPattern[] = [
  // Lot - implantation mono
  { regex: /^([A-H][0-9][0-9a-z] [0-9]{3}) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'lot', typeValue: 'lot' },

  // Corpus C
  { regex: /^(C [1-3][A-Z]+[A-Za-z]) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'corpus', typeValue: 'corpus' },

  // Corpus D
  { regex: /^(D [A-Z]+[A-Za-z]) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'corpus', typeValue: 'corpus' },

  // Lot - recueils statistiques D11 31X
  { regex: /^(D11 31[5-9]) [A-Z]{3} [0-9]{4}$/, family: 'lot', typeValue: 'recueil statistique' },

  // Lot - études de population D12
  { regex: /^(D12 [0-9]{3}) [A-Z]{3} [A-Z]{3}$/, family: 'lot', typeValue: 'étude de population' },

  // Grands formats
  { regex: /^([A-H] GF) (?:[0-9]+|[A-Z]{3})$/, family: 'other', typeValue: 'grand format' },

  // Cartes Asie
  { regex: /^(G CARTO) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'other', typeValue: 'carte' },

  // Brochures
  { regex: /^([A-H] BR) [0-9]+$/, family: 'other', typeValue: 'brochure' },

  // Tirés à part
  { regex: /^([A-H] TAP) [0-9]+$/, family: 'other', typeValue: 'tiré à part' },

  // Médias
  { regex: /^([A-H] MEDIA) (?:[0-9]+|[A-Z]{3})$/, family: 'other', typeValue: 'média' },

  // Microformes
  { regex: /^([A-H] MICRO) (?:[0-9]+|[A-Z]{3})$/, family: 'other', typeValue: 'microforme' },

  // Périodiques (forme obsolète)
  { regex: /^([A-H] PERIO) [0-9]+$/, family: 'other', typeValue: 'périodique' },

  // Périodiques
  { regex: /^(P[0-9]{4})$/, family: 'other', typeValue: 'périodique' },
];

/**
 * Familles de cotes actuellement vérifiées dans Plac.
 */
const PLAC_CHECKED_FAMILIES: CallNumberFamily[] = ['lot', 'corpus'];

/**
 * Indique si le résultat d'analyse d'une cote correspond à un type
 * actuellement vérifié dans Plac (lot ou corpus).
 *
 * @param {ExtractResult} extract Le résultat de `analyzeCallNumber`.
 * @returns {boolean} `true` si la cote doit être vérifiée dans Plac.
 */
export function isPlacCheckable(extract: ExtractResult): boolean {
  return PLAC_CHECKED_FAMILIES.includes(extract.family);
}

/**
 * Analyse une cote déjà nettoyée pour en extraire son type et son code principal.
 *
 * Cette fonction fonctionne comme suit :
 *  1. Confronte la cote à l'ensemble des motifs connus (voir `regex_cotes.md` :
 *     lot, corpus, recueils statistiques D11, études de population D12,
 *     grand format, carte, brochure, tiré à part, média, microforme, périodique).
 *  2. Dès qu'un motif correspond, retourne un objet `ExtractResult` avec :
 *      - `fullValue` : la cote complète
 *      - `mainPart` : la partie de la cote qui identifie la ressource (sans le
 *        suffixe final de désambiguïsation)
 *      - `typeValue` : le libellé du type de cote (ex. `"lot"`, `"corpus"`,
 *        `"grand format"`, `"périodique"`...)
 *      - `family` : `"lot"`, `"corpus"` ou `"other"` — seules les deux
 *        premières familles sont vérifiées dans Plac (voir `isPlacCheckable`)
 *  3. Si la cote ne correspond à aucun motif connu, lève une erreur.
 *
 * @param {string} cleaned La cote déjà nettoyée à analyser.
 * @returns {ExtractResult} Les informations extraites de la cote.
 * @throws {Error} Si la cote n'est pas dans un format autorisé.
 */
export function analyzeCallNumber(cleaned: string): ExtractResult {
  for (const { regex, family, typeValue } of PATTERNS) {
    const match = cleaned.match(regex);
    if (match) {
      return {
        fullValue: cleaned,
        mainPart: match[1],
        typeValue,
        family
      };
    }
  }

  // Si aucun match n'a eu lieu, c'est une erreur de forme !
  throw new Error(`La valeur '${cleaned}' n'est pas une forme de cote autorisée.`);
}
