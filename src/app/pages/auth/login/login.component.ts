import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

// PrimeNG
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ProgressBarModule } from 'primeng/progressbar';
import { StepsModule } from 'primeng/steps';

import { AuthService, OtpVerificationResponse } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    CardModule,
    InputTextModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    MessageModule,
    StepsModule,
    ProgressBarModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  public formGroup!: FormGroup;
  public formArray!: FormArray;

  public currentStep = 0;
  public steps = [
    { label: 'Credenciales', icon: 'pi pi-user' },
    { label: 'Verificación OTP', icon: 'pi pi-key' },
    { label: 'Completado', icon: 'pi pi-check' }
  ];

  public tempToken = '';
  public errorMessage = '';
  public isLoading = false;

  constructor(
    private formBuilder: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.initializeForms();
  }

  private initializeForms(): void {
    this.formArray = this.formBuilder.array([
      this.formBuilder.group({
        username: ['', [Validators.required, Validators.minLength(3)]],
        password: ['', [Validators.required, Validators.minLength(6)]]
      }),
      this.formBuilder.group({
        otp: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]]
      })
    ]);

    this.formGroup = this.formBuilder.group({});
    this.formArray.controls.forEach((control, index) => {
      this.formGroup.addControl(index.toString(), control);
    });
  }

  get credentialsForm(): FormGroup { return this.formArray.at(0) as FormGroup; }
  get otpForm(): FormGroup { return this.formArray.at(1) as FormGroup; }

  get username() { return this.credentialsForm.get('username'); }
  get password() { return this.credentialsForm.get('password'); }
  get otp() { return this.otpForm.get('otp'); }

  onCredentialsSubmit(): void {
    if (this.credentialsForm.invalid) {
      this.markFormGroupTouched(this.credentialsForm);
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;

    const { username, password } = this.credentialsForm.value;

    this.authService.login(username, password).subscribe({
      next: (res) => {
        this.isLoading = false;

        const temp = res?.data?.tempToken;
        if (temp) {
          this.tempToken = temp;
          this.errorMessage = '';
          this.nextStep(); // paso 0 -> 1 (OTP)
        } else {
          // Si tu backend algún día hiciera login sin OTP:
          const directToken = (res as any)?.data?.token || (res as any)?.token;
          if (directToken) {
            localStorage.setItem('token', directToken);
            this.router.navigate(['/tasks']);
          } else {
            this.errorMessage = 'Respuesta inesperada del servidor';
          }
        }
      },
      error: (err) => this.handleLoginError(err)
    });
  }

  onOtpSubmit(): void {
    if (this.otpForm.invalid) {
      this.markFormGroupTouched(this.otpForm);
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    const otpValue = this.otp?.value;

    // No es obligatorio sincronizar, pero ayuda
    this.authService.getServerTime().subscribe({
      next: () => this.performOtpVerification(otpValue),
      error: () => this.performOtpVerification(otpValue)
    });
  }

  private performOtpVerification(otpValue: string): void {
    this.authService.verifyOtp(otpValue, this.tempToken).subscribe({
      next: (res: OtpVerificationResponse) => {
        this.isLoading = false;
        const token = res?.data?.token;
        if (token) {
          this.currentStep = 2; // pantalla de éxito
          setTimeout(() => {
            localStorage.setItem('token', token);
            this.router.navigate(['/tasks']);
          }, 1500);
        } else {
          this.errorMessage = 'No se recibió token de autenticación';
        }
      },
      error: (err) => this.handleOtpError(err)
    });
  }

  private handleLoginError(err: any): void {
    this.isLoading = false;
    if (err.status === 401) {
      this.errorMessage = 'Usuario o contraseña incorrectos';
    } else if (err.status === 400) {
      this.errorMessage = err.error?.error || 'Datos inválidos';
    } else if (err.status === 500) {
      this.errorMessage = 'Error interno del servidor';
    } else {
      this.errorMessage = 'Error de conexión. Intenta nuevamente.';
    }
  }

  private handleOtpError(err: any): void {
    this.isLoading = false;

    if (err.status === 401) {
      const msg = err.error?.error || '';
      if (msg.includes('expirado') || msg.toLowerCase().includes('expired')) {
        this.errorMessage = 'Token temporal expirado. Vuelve a iniciar sesión.';
        this.resetToCredentials();
      } else if (msg.includes('OTP') || msg.toLowerCase().includes('invalid')) {
        this.errorMessage = 'Código OTP incorrecto. Verifica el código en tu app.';
      } else {
        this.errorMessage = 'Error de autenticación. Verifica tu código OTP.';
      }
    } else if (err.status === 400) {
      this.errorMessage = err.error?.error || 'Datos inválidos';
    } else if (err.status === 500) {
      this.errorMessage = 'Error interno del servidor';
    } else if (err.status === 0) {
      this.errorMessage = 'Error de conexión. Verifica tu internet.';
    } else {
      this.errorMessage = 'Error de verificación. Intenta nuevamente.';
    }
  }

  resetToCredentials(): void {
    this.currentStep = 0;
    this.otpForm.reset();
    this.tempToken = '';
    this.errorMessage = '';
    this.isLoading = false;
  }

  nextStep(): void { if (this.currentStep < this.steps.length - 1) this.currentStep++; }
  previousStep(): void { if (this.currentStep > 0) this.currentStep--; }
  clearError(): void { this.errorMessage = ''; }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => formGroup.get(key)?.markAsTouched());
  }

  getErrorMessage(controlName: string, formGroup: FormGroup): string {
    const control = formGroup.get(controlName);
    if (control?.hasError('required')) return `${controlName} es requerido`;
    if (control?.hasError('minlength')) {
      const minLength = control.errors?.['minlength']?.requiredLength;
      return `${controlName} debe tener al menos ${minLength} caracteres`;
    }
    if (control?.hasError('pattern')) return 'El código OTP debe tener 6 dígitos numéricos';
    return '';
  }

  onGenerateTestOtp(): void {
    const username = this.credentialsForm.get('username')?.value;
    if (!username) {
      this.errorMessage = 'Necesitas un username para generar OTP de prueba';
      return;
    }
    this.authService.generateTestOtp(username).subscribe({
      next: (res) => {
        console.log('OTP de prueba:', res.current_otp);
        this.errorMessage = `OTP de prueba: ${res.current_otp}`;
      },
      error: (err) => console.error('Error generando OTP de prueba:', err)
    });
  }
}
