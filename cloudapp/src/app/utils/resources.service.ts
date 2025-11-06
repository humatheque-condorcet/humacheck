import { Injectable } from '@angular/core'
import { HttpClient, HttpHeaders, HttpParams  } from "@angular/common/http"
import { Resource } from '../models/resource'
import { Observable } from 'rxjs'
import { environment } from '../environment'

/**
 * Provides services for call numbers
 */

@Injectable({
  providedIn: 'root'
})

export class ResourcesService {
  BASE_URL: string = `${environment.placURL}`

  constructor(private http: HttpClient) {}

  /**
   * Gets all lots
   * @returns {Observable<any>} an observable with all the lots
   */
  all(params: string = ""): Observable<any> {
    return this.http.get<any>(`${this.BASE_URL}/lots`)
  }

  /**
   * Gets lot from a lot's code
   * @returns {Observable<Lot>} an observable with one lot
   */
  get_by_code(code: string = "", typeResource: string = ""): Observable<Resource> {
    typeResource = typeResource === "lot" ? "lots" : "corpora";
   
    return this.http.get<Resource>(`${this.BASE_URL}/${typeResource}/code/${code}`)
  }
}