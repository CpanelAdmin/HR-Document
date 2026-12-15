import {Injectable,inject} from '@angular/core';
import {Api} from './api.service';
export interface LeaveTypes {current:string[];all:string[];}
@Injectable({providedIn:'root'})
export class LeaveTypesService {
 private api=inject(Api);private request?:Promise<LeaveTypes>;
 load(){return this.request??=this.api.get<LeaveTypes>('/leave-types').catch(error=>{this.request=undefined;throw error;});}
}
