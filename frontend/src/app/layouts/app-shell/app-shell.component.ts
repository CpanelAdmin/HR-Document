import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { Api } from '../../core/services/api.service';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';
@Component({ standalone: true, imports: [RouterOutlet, SidebarComponent, HeaderComponent], templateUrl: './app-shell.component.html' })
export class AppShellComponent {
    cd = inject(ChangeDetectorRef);
    api = inject(Api);
    router = inject(Router);
    error = '';
    async logout() { try {
        await this.api.logout();
        await this.router.navigateByUrl('/login');
    }
    catch (e) {
        this.error = this.api.error(e);
        this.cd.markForCheck();
    } }
}
