import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ProgressBarModule } from 'primeng/progressbar';
import { StepsModule } from 'primeng/steps';

import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { AuthService, RegisterApiResponse, RegisterData } from '../../../core/auth/auth.service';

// ✅ CAMBIO PRINCIPAL: Import estático de qrcode
import * as QRCode from 'qrcode';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    ButtonModule,
    CardModule,
    MessageModule,
    StepsModule,
    ProgressBarModule
  ],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css']
})
export class RegisterComponent {
  formGroup!: FormGroup;
  formArray!: FormArray;

  currentStep = 0;
  steps = [
    { label: 'Datos Básicos', icon: 'pi pi-user' },
    { label: 'Seguridad', icon: 'pi pi-shield' },
    { label: 'Configuración MFA', icon: 'pi pi-qrcode' },
    { label: 'Completado', icon: 'pi pi-check' }
  ];

  errorMessage = '';
  isLoading = false;

  qrCodeUrl = '';
  qrSafeUrl: SafeUrl | null = null;
  otpauthUrl = '';

  @ViewChild('qrCanvas') qrCanvas!: ElementRef<HTMLCanvasElement>;
  qrRendered = false;

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    private sanitizer: DomSanitizer
  ) {
    this.initForms();
  }

  private initForms(): void {
    this.formArray = this.fb.array([
      this.fb.group({
        username: ['', [Validators.required, Validators.minLength(3)]],
        email: ['', [Validators.required, Validators.email]],
        birthdate: ['', [Validators.required]]
      }),
      this.fb.group({
        password: ['', [Validators.required, Validators.minLength(6)]],
        confirmPassword: ['', [Validators.required]],
        secret_question: ['', [Validators.required]],
        secret_answer: ['', [Validators.required]]
      }, { validators: this.passwordMatchValidator })
    ]);
    this.formGroup = this.fb.group({});
    this.formArray.controls.forEach((c, i) => this.formGroup.addControl(i.toString(), c));
  }

  private passwordMatchValidator(group: FormGroup) {
    const p = group.get('password')?.value;
    const c = group.get('confirmPassword')?.value;
    if (p && c && p !== c) {
      group.get('confirmPassword')?.setErrors({ passwordMismatch: true });
      return { passwordMismatch: true };
    }
    return null;
  }

  // Getters
  get basicDataForm(): FormGroup { return this.formArray.at(0) as FormGroup; }
  get securityForm(): FormGroup { return this.formArray.at(1) as FormGroup; }

  get username() { return this.basicDataForm.get('username'); }
  get email() { return this.basicDataForm.get('email'); }
  get birthdate() { return this.basicDataForm.get('birthdate'); }
  get password() { return this.securityForm.get('password'); }
  get confirmPassword() { return this.securityForm.get('confirmPassword'); }
  get secret_question() { return this.securityForm.get('secret_question'); }
  get secret_answer() { return this.securityForm.get('secret_answer'); }

  onBasicDataSubmit(): void {
    if (this.basicDataForm.invalid) { this.markTouched(this.basicDataForm); return; }
    this.currentStep = 1;
  }

  onSecuritySubmit(): void {
    if (this.securityForm.invalid) { this.markTouched(this.securityForm); return; }

    this.errorMessage = '';
    this.isLoading = true;

    const b = this.basicDataForm.value;
    const s = this.securityForm.value;

    const payload: RegisterData = {
      username: b.username,
      email: b.email,
      birthdate: b.birthdate,
      password: s.password,
      secret_question: s.secret_question,
      secret_answer: s.secret_answer
    };

    this.auth.register(payload).subscribe({
      next: async (body: RegisterApiResponse) => {
        this.isLoading = false;

        const qrFromUrl = body?.data?.qrCodeUrl;
        const qrFromB64 = body?.data?.qrPngBase64;
        this.otpauthUrl = body?.data?.otpauthUrl || '';

        let finalSrc = qrFromUrl ?? (qrFromB64 ? `data:image/png;base64,${qrFromB64}` : '');

        // Si backend mandó imagen, úsala
        if (finalSrc) {
          this.qrCodeUrl = finalSrc;
          this.qrSafeUrl = this.sanitizer.bypassSecurityTrustUrl(finalSrc);
          this.qrRendered = false;
          this.currentStep = 2;
          return;
        }

        // Si no mandó imagen pero sí otpauthUrl: intentamos generar dataURL
        if (this.otpauthUrl) {
          try {
            // ✅ CAMBIO: Ya no es import dinámico, usamos QRCode directamente
            finalSrc = await QRCode.toDataURL(this.otpauthUrl, { margin: 1, width: 256 });

            this.qrCodeUrl = finalSrc;
            this.qrSafeUrl = this.sanitizer.bypassSecurityTrustUrl(finalSrc);
            this.qrRendered = false;
            this.currentStep = 2;
            return;
          } catch (e) {
            console.warn('Fallo toDataURL (posible CSP). Intentando canvas...', e);
          }

          // Plan B definitivo: canvas (evita CSP de img-src)
          try {
            // ✅ CAMBIO: Ya no es import dinámico, usamos QRCode directamente
            const canvas = this.qrCanvas?.nativeElement;
            if (canvas) {
              await QRCode.toCanvas(canvas, this.otpauthUrl, { margin: 1, width: 256 });
              this.qrCodeUrl = '';
              this.qrSafeUrl = null;
              this.qrRendered = true;
              this.currentStep = 2;
              return;
            }
          } catch (e2) {
            console.error('No se pudo generar el QR en canvas:', e2);
          }
        }

        this.errorMessage = 'No se pudo generar el código QR. Intenta nuevamente.';
      },
      error: (err) => {
        this.isLoading = false;
        this.handleRegisterError(err);
      }
    });
  }

  onQrLoad(_e?: Event): void {}

  onQrError(_e?: Event): void {
    // Oculta la imagen para que se muestre el bloque <canvas> del *ngIf
    this.qrCodeUrl = '';
    this.qrSafeUrl = null;

    // Intenta renderizar en canvas (evita CSP de img-src data:)
    this.renderQrToCanvas().then((ok) => {
      if (!ok) {
        this.errorMessage = 'No se pudo mostrar el QR. Abre el enlace en una nueva pestaña o reintenta.';
      }
    });
  }

  onMfaComplete(): void {
    this.currentStep = 3;
    setTimeout(() => this.router.navigate(['/auth/login']), 2000);
  }

  previousStep(): void { if (this.currentStep > 0) this.currentStep--; }
  clearError(): void { this.errorMessage = ''; }

  private markTouched(group: FormGroup): void {
    Object.keys(group.controls).forEach(k => group.get(k)?.markAsTouched());
  }

  private handleRegisterError(err: any): void {
    const msg = err?.error?.error || err?.message || 'Error de conexión. Intenta nuevamente.';
    if (err.status === 409) {
      this.errorMessage = (msg === 'El nombre de usuario ya existe' || msg === 'El email ya está registrado')
        ? msg : 'El usuario o email ya existe';
    } else if (err.status === 400) {
      this.errorMessage = msg;
    } else if (err.status === 503) {
      this.errorMessage = 'Servicio temporalmente no disponible';
    } else if (err.status === 500) {
      this.errorMessage = 'Error interno del servidor';
    } else {
      this.errorMessage = msg;
    }
  }

  getErrorMessage(controlName: string, formGroup: FormGroup): string {
    const c = formGroup.get(controlName);
    if (c?.hasError('required')) return `${this.labelOf(controlName)} es requerido`;
    if (c?.hasError('email')) return 'Ingresa un email válido';
    if (c?.hasError('minlength')) {
      const min = c.errors?.['minlength']?.requiredLength;
      return `${this.labelOf(controlName)} debe tener al menos ${min} caracteres`;
    }
    if (c?.hasError('passwordMismatch')) return 'Las contraseñas no coinciden';
    return '';
  }

  // ✅ CAMBIO: Ya no es import dinámico, usamos QRCode directamente
  private async renderQrToCanvas(): Promise<boolean> {
    try {
      const canvas = this.qrCanvas?.nativeElement;
      if (!canvas || !this.otpauthUrl) return false;
      await QRCode.toCanvas(canvas, this.otpauthUrl, { margin: 1, width: 256 });
      this.qrRendered = true;
      return true;
    } catch (e) {
      console.error('No se pudo generar el QR en canvas:', e);
      return false;
    }
  }

  private labelOf(k: string): string {
    const m: Record<string, string> = {
      username: 'Nombre de usuario',
      email: 'Email',
      birthdate: 'Fecha de nacimiento',
      password: 'Contraseña',
      confirmPassword: 'Confirmar contraseña',
      secret_question: 'Pregunta secreta',
      secret_answer: 'Respuesta secreta'
    };
    return m[k] || k;
  }
}