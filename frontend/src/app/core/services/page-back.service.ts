import {Injectable,signal} from '@angular/core';
@Injectable({providedIn:'root'})
export class PageBackService {
 readonly action=signal<null|{owner:object;run:()=>void;disabled:()=>boolean}>(null);
 register(owner:object,run:()=>void,disabled:()=>boolean){this.action.set({owner,run,disabled});}
 clear(owner:object){if(this.action()?.owner===owner)this.action.set(null);}
}
