import { Injectable } from "@angular/core";
import { CloudAppRestService, HttpMethod } from "@exlibris/exl-cloudapp-angular-lib";
import { Observable } from "rxjs";
import { Bib } from "../models/bib";
import { Holding } from "../models/holding";
import { ExtractResult } from "../models/extract-result";

@Injectable({
  providedIn: 'root'  
})
export class BibUtils {
  constructor(private restService: CloudAppRestService) {}

  /** Retrieve all possible locations */
  getLocations(): Observable<any> {
    return this.restService.call(`/conf/libraries/GED/locations`);
  }

  /** Retrieve a single BIB record */
  getBib (mmsId: string): Observable<Bib> {
    return this.restService.call(`/bibs/${mmsId}`);
  }

  /** Retrieve a single HOLDING record */
  getHolding (link: string): Observable<Holding> {
    return this.restService.call(`${link}`);
  }

  /** Update a BIB record with the specified MARCXML */
  updateBib( bib: Bib ): Observable<Bib> {
    return this.restService.call( {
      url: `/bibs/${bib.mms_id}`,
      headers: { 
        "Content-Type": "application/xml",
        Accept: "application/json" },
      requestBody: `<bib>${bib.anies}</bib>`,
      method: HttpMethod.PUT
    });
  }

  /** Update a HOLDING record with the specified MARCXML */
  updateHolding( holding: Holding ): Observable<Holding> {
    return this.restService.call( {
      url: holding.link,
      headers: { 
        "Content-Type": "application/xml",
        Accept: "application/json" },
      requestBody: `<holding>${holding.anies}</holding>`,
      method: HttpMethod.PUT
    });
  } 
  
  /**
   * Analyser une cote déjà nettoyée pour en extraire un code de lot ou de corpus
   */
  analyzeCallNumber(cleaned: string): ExtractResult {
    const pattern1 = /^([A-H][0-9][A-Za-z0-9] [0-9]{3}) [A-Z0-9]{3,5}$/; // lots
    const pattern2 = /^(C\s[123][A-Z0-9_\-]{0,7}[a-z]?|D\s[A-Z0-9_\-]{0,6}[a-z]?)\s[A-Z0-9]{1,5}$/; // corpus

    const match1 = cleaned.match(pattern1);
    const match2 = cleaned.match(pattern2);

    if (match1) {
      return {
        fullValue: cleaned,
        mainPart: match1[1],
        typeValue: "lot"
      };
    }

    if (match2) {
      return {
        fullValue: cleaned,
        mainPart: cleaned.replace(/\s[A-Z0-9]{1,5}$/, ''),
        typeValue: "corpus"
      };
    }

    // Si aucun match n'a eu lieu, c'est une erreur de forme !
    throw new Error(`La valeur '${cleaned}' n'est pas une forme de cote autorisée.`);
  }
  
}