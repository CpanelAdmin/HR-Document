import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Api } from '../services/api.service';
export const authGuard: CanActivateFn = async () => { const api = inject(Api), router = inject(Router); return await api.session() || router.createUrlTree(['/login']); };
export const adminGuard: CanActivateFn = () => { const api = inject(Api), router = inject(Router); return api.user()?.roles.includes('Admin') || router.createUrlTree(['/app/create']); };

export const employeeManagementGuard: CanActivateFn = () => { const api=inject(Api), router=inject(Router); return api.canManageEmployees || router.createUrlTree(['/app/create']); };
export const employeeDetailGuard: CanActivateFn = route => { const api=inject(Api), router=inject(Router); return api.canManageEmployees || route.paramMap.get('id')===api.user()?.id || router.createUrlTree(['/app/create']); };

export const trainerAssessmentGuard:CanActivateFn=()=>{const api=inject(Api),router=inject(Router);return api.canManageEmployees||api.isTrainer()||router.createUrlTree(['/app/create']);};
