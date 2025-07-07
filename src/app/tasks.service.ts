import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface Task {
  id?: number;
  title: string;
  description: string;
  completed?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class TasksService {
  private baseUrl = 'http://localhost:5000/task'; // ← Gateway al backend Flask

  constructor(private http: HttpClient) {}

  // Obtener todas las tareas
  getTasks(): Observable<any> {
    return this.http.get(`${this.baseUrl}/all`);
  }

  // Obtener una tarea por ID
  getTask(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/${id}`);
  }

  // Crear una nueva tarea
  createTask(task: Task): Observable<any> {
    return this.http.post(`${this.baseUrl}/create`, task);
  }

  // Actualizar una tarea existente
  updateTask(id: number, task: Task): Observable<any> {
    return this.http.put(`${this.baseUrl}/update/${id}`, task);
  }

  // Eliminar una tarea
  deleteTask(id: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}/delete/${id}`);
  }
}
