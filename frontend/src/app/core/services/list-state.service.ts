import {DestroyRef,Injectable,inject} from '@angular/core';
import {NavigationEnd,NavigationStart,Router} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
/** Keep only explicitly selected list controls, never response data or detail drafts. */
export class ListStateStore {
 private values=new Map<string,Record<string,unknown>>();
 belongs(url:string,root:string){const path=url.split(/[?#]/)[0];return path===root||path.startsWith(root+'/');}
 read(root:string){const value=this.values.get(root);return value?structuredClone(value):undefined;}
 save(root:string,value:Record<string,unknown>){this.values.set(root,structuredClone(value));}
 leave(url:string){for(const root of this.values.keys())if(!this.belongs(url,root))this.values.delete(root);}
}
@Injectable({providedIn:'root'})
export class ListStateService {
 private router=inject(Router);private store=new ListStateStore();
 constructor(){this.router.events.pipe(takeUntilDestroyed()).subscribe(event=>{if(event instanceof NavigationEnd)this.store.leave(event.urlAfterRedirects);});}
 bind<T extends object>(owner:T,root:string,fields:(keyof T)[],destroyRef:DestroyRef){
 const saved=this.store.read(root);if(saved)for(const field of fields)if(Object.prototype.hasOwnProperty.call(saved,field))owner[field]=saved[String(field)] as T[keyof T];
 this.router.events.pipe(takeUntilDestroyed(destroyRef)).subscribe(event=>{
 if(!(event instanceof NavigationStart)||!this.store.belongs(event.url,root))return;
 const value:Record<string,unknown>={};for(const field of fields)value[String(field)]=owner[field];this.store.save(root,value);
 });
 }
}
