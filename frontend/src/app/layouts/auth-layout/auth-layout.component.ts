import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
@Component({ selector: 'app-auth-layout', standalone: true, imports: [RouterLink], templateUrl: './auth-layout.component.html' })
export class AuthLayoutComponent {
    @Input()
    register = false;
}
