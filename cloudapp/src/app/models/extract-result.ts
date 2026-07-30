/**
 * Regroupement Plac d'une cote : seuls les lots et les corpus sont
 * vérifiables via `PlacService` pour le moment.
 */
export type CallNumberFamily = 'lot' | 'corpus' | 'other';

export type ExtractResult = {
  fullValue: string;
  mainPart: string;
  typeValue: string;
  family: CallNumberFamily;
}