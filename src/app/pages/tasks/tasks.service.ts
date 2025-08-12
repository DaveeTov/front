import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

export interface Task {
  id?: number;
  name: string;
  description: string;
  create_at?: string;
  deadline: string;
  status?: 'InProgress' | 'Revision' | 'Completed' | 'Paused';
  priority?: 'Low' | 'Medium' | 'High' | 'Critical';
  isAlive?: boolean;
  updated_at?: string;
}

export interface TaskResponse {
  tasks: Task[];
  total_count?: number;
  returned_count?: number;
  filters_applied?: any;
}

export interface TaskStats {
  total_tasks: number;
  overdue_tasks: number;
  status_distribution: Record<string, number>;
  priority_distribution: Record<string, number>;
  generated_at: string;
}

@Injectable({
  providedIn: 'root'
})
export class TasksService {
  private apiUrl = 'https://api-gateway-9zlp.onrender.com/tasks';

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('access_token') ||
                  localStorage.getItem('token') ||
                  localStorage.getItem('auth_token');

    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (token) headers = headers.set('Authorization', `Bearer ${token}`);
    return headers;
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'Error interno del servidor';

    if (error.error instanceof ErrorEvent) {
      errorMessage = `Error: ${error.error.message}`;
    } else {
      if (error.status === 401) {
        errorMessage = 'Sesión expirada. Por favor, inicia sesión nuevamente.';
        localStorage.removeItem('access_token');
        localStorage.removeItem('token');
        localStorage.removeItem('auth_token');
      } else if (error.status === 403) {
        errorMessage = 'No tienes permisos para realizar esta acción.';
      } else if (error.status === 404) {
        errorMessage = 'Recurso no encontrado.';
      } else if (error.status === 500) {
        errorMessage = (typeof error.error === 'string' ? error.error : error.error?.error) || 'Error interno del servidor.';
      } else if (error.status === 0) {
        errorMessage = 'No se pudo conectar al servidor. Verifica tu conexión.';
      } else {
        errorMessage = (typeof error.error === 'string' ? error.error : error.error?.error) || `Error ${error.status}: ${error.statusText}`;
      }
    }

    console.error('TasksService Error:', errorMessage, error);
    return throwError(() => new Error(errorMessage));
  }

  getTasks(filters?: { status?: string; priority?: string; limit?: number; offset?: number; }): Observable<TaskResponse> {
    let url = this.apiUrl;
    const params: string[] = [];

    if (filters) {
      if (filters.status) params.push(`status=${encodeURIComponent(filters.status)}`);
      if (filters.priority) params.push(`priority=${encodeURIComponent(filters.priority)}`);
      if (filters.limit !== undefined) params.push(`limit=${filters.limit}`);
      if (filters.offset !== undefined) params.push(`offset=${filters.offset}`);
    }

    if (params.length > 0) url += '?' + params.join('&');

    return this.http.get<TaskResponse>(url, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError.bind(this)));
  }

  getTask(id: number): Observable<{ task: Task }> {
    return this.http.get<{ task: Task }>(`${this.apiUrl}/${id}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError.bind(this)));
  }

  createTask(task: Task): Observable<{ message: string; task: Task }> {
    return this.http.post<{ message: string; task: Task }>(this.apiUrl, task, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError.bind(this)));
  }

  updateTask(id: number, task: Task): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, task, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError.bind(this)));
  }

  updateTaskStatus(id: number, status: Task['status']): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}/status`, { status }, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError.bind(this)));
  }

  deleteTask(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError.bind(this)));
  }

  getTaskStats(): Observable<TaskStats> {
    return this.http.get<TaskStats>(`${this.apiUrl}/stats`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError.bind(this)));
  }

  checkServiceHealth(): Observable<any> {
    return this.http.get<any>('https://api-gateway-9zlp.onrender.com/health')
      .pipe(catchError(this.handleError.bind(this)));
  }
}
