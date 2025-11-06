import { Component, Input } from '@angular/core';
import { Holding } from '../models/holding';


@Component({
  selector: 'app-holding-info',          
  templateUrl: './holding-info.component.html',
  styleUrls: ['./holding-info.component.scss']
})
export class HoldingInfoComponent {
  @Input() holding!: Holding;  
}
