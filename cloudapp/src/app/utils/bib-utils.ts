import { Injectable } from "@angular/core";
import { CloudAppRestService, HttpMethod } from "@exlibris/exl-cloudapp-angular-lib";
import { Observable } from "rxjs";
import { Bib } from "../types/bib";
import { Holding } from "../types/holding";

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
  
}