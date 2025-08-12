import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, firstValueFrom, throwError } from 'rxjs';

export interface LoginResponse {
  success?: boolean;
  message: string;
  tempToken?: string;
  token?: string;
  data?: any;
}

export interface OtpVerificationResponse {
  success: boolean;
  message: string;
  data: {
    token: string;
    user: {
      id: number;
      username: string;
      email: string;
    };
    expires_in: number;
  };
  server_time: string;
}

export interface RegisterApiResponse {
  success: boolean;
  message: string;
  server_time: string;
  data: {
    user_id: number;
    username: string;
    email: string;
    qrCodeUrl?: string;
    qrPngBase64?: string;
    otpauthUrl?: string;
  };
}

export interface ServerTimeResponse {
  server_utc: string;
  unix_timestamp: number;
  timezone: string;
}

export interface RegisterData {
  username: string;
  email: string;
  birthdate: string;
  password: string;
  secret_question: string;
  secret_answer: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly API_URL = 'https://api-gateway-9zlp.onrender.com/auth';

  constructor(private http: HttpClient) {}

  login(username: string, password: string): Observable<LoginResponse> {
    const loginData = { username, password };
    return this.http.post<LoginResponse>(`${this.API_URL}/login`, loginData)
      .pipe(
        catchError((err) => throwError(() => err))
      );
  }

  verifyOtp(otpCode: string, tempToken: string): Observable<OtpVerificationResponse> {
    if (!tempToken?.trim()) {
      return throwError(() => new Error('Token temporal requerido'));
    }
    const otpData = { otpCode: otpCode.trim(), tempToken: tempToken.trim() };
    return this.http.post<OtpVerificationResponse>(`${this.API_URL}/verify-otp`, otpData)
      .pipe(
        catchError((err) => throwError(() => err))
      );
  }

  register(userData: RegisterData): Observable<RegisterApiResponse> {
    return this.http.post<RegisterApiResponse>(`${this.API_URL}/register?include_qr=true`, userData)
      .pipe(
        catchError((err) => throwError(() => err))
      );
  }

  getServerTime(): Observable<ServerTimeResponse> {
    return this.http.get<ServerTimeResponse>(`${this.API_URL}/server-time`)
      .pipe(
        catchError((err) => throwError(() => err))
      );
  }

  generateTestOtp(username: string): Observable<any> {
    return this.http.post<any>(`${this.API_URL}/generate-test-otp`, { username })
      .pipe(
        catchError((err) => throwError(() => err))
      );
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('authToken');
  }

  isAuthenticated(): boolean {
    const token = localStorage.getItem('token') || localStorage.getItem('authToken');
    return !!token;
  }

  getToken(): string | null {
    return localStorage.getItem('token') || localStorage.getItem('authToken');
  }

  healthCheck(): Observable<any> {
    return this.http.get(`${this.API_URL}/health`)
      .pipe(
        catchError((err) => throwError(() => err))
      );
  }

  debugToken(token: string): void {
    if (!token || typeof token !== 'string') return;
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        atob(parts[1]); // Decodifica payload, pero no imprime
      }
    } catch {}
  }

  async syncTimeAndVerifyOtp(otpCode: string, tempToken: string): Promise<OtpVerificationResponse> {
    try {
      await firstValueFrom(this.getServerTime());
      return await firstValueFrom(this.verifyOtp(otpCode, tempToken));
    } catch (e) {
      throw e;
    }
  }
}
