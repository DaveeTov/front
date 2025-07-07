import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:5000/auth'; // API Gateway

  constructor(private http: HttpClient) {}

  /**
   * Este código funciona porque no usa `withCredentials: true`,
   * lo cual hace que el navegador no active el chequeo estricto de CORS con credenciales.
   * Sin embargo, no se enviarán ni recibirán cookies de sesión.
   */
  login(username: string, password: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/login`, {
      username,
      password
    });
  }

 register(data: {
  username: string;
  password: string;
  email: string;
  birthdate: string;
  secret_question: string;
  secret_answer: string;
}): Observable<any> {
  return this.http.post(`${this.apiUrl}/register`, data);
}


}
