import { Entity } from "@exlibris/exl-cloudapp-angular-lib";

export interface EntityExtended extends Entity {
  callNumber?: string | null;
}
