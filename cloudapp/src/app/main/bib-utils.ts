import { Injectable } from "@angular/core";
import { CloudAppRestService, HttpMethod } from "@exlibris/exl-cloudapp-angular-lib";
import { Observable } from "rxjs";

export interface Bib {
  link: string,
  mms_id: string;
  title: string;
  author: string;
  record_format: string;
  anies: any;
}

export interface Holding {
  mms_id: string;
  holding_id: string;
  anies: any;
  link: string;
  title: string;
  author: string;
  call_number_value: string;
  call_number_prefix: string;
  call_number_type: string;
  location: string;
}

@Injectable({
  providedIn: 'root'  
})
export class BibUtils {
    constructor(private restService: CloudAppRestService) {}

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

  /** Update a BIB record with the specified MARCXML */
  updateHolding( bib: Bib ): Observable<Bib> {
    return this.restService.call( {
      url: `/bibs/${bib.mms_id}`,
      headers: { 
        "Content-Type": "application/xml",
        Accept: "application/json" },
      requestBody: `<bib>${bib.anies}</bib>`,
      method: HttpMethod.PUT
    });
  }    
  
}