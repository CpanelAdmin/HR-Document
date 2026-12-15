import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Api } from '../services/api.service';
export const authGuard: CanActivateFn = async () => { const api = inject(Api), router = inject(Router); return await api.session() || router.createUrlTree(['/login']); };
const screenGuard:CanActivateFn=(route,state)=>{const api=inject(Api),router=inject(Router);return api.canRoute(state.url)||router.createUrlTree(['/app/employees',api.user()?.id]);};
export const adminGuard=screenGuard;export const employeeManagementGuard=screenGuard;export const employeeDetailGuard=screenGuard;export const trainerAssessmentGuard=screenGuard;export const personalAreaGuard=screenGuard;
