import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router'; // 👈 Router importado

import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';

import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    CardModule,
    InputTextModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  public text1: string = '';
  public text2: string = '';

  constructor(
    private authService: AuthService,
    private router: Router // 👈 Se inyecta el router
  ) {}

  onLogin(): void {
    this.authService.login(this.text1, this.text2).subscribe({
      next: (res) => {
        console.log(`✅ ${res.message}\nToken: ${res.token}`);
        localStorage.setItem('token', res.token);

        // 👇 Redirigir a dashboard (ajusta esta ruta según tu aplicación)
       this.router.navigate(['/tasks']);

      },
      error: (err) => {
        console.log(`❌ ${err.error?.error || 'Error al iniciar sesión'}`);
      }
    });
  }
}
