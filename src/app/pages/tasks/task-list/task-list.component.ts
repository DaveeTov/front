import { CommonModule, DatePipe } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputTextarea } from 'primeng/inputtextarea';
import { ProgressBarModule } from 'primeng/progressbar';
import { SelectModule } from 'primeng/select';
import { SplitterModule } from 'primeng/splitter';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';

// Logs (modal)
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';

import { AuthService } from '../../../core/auth/auth.service';
import { LogsService, LogsSummary, RecentLogs } from '../../../core/Logs/logs.service';
import { Task, TasksService } from '../tasks.service';

interface KanbanTask {
  id: number;
  name: string;
  description: string;
  create_at: string;
  deadline: string;
  color: string;
  status: 'InProgress' | 'Revision' | 'Completed' | 'Paused';
}
interface KanbanColumn {
  header: string;
  status: KanbanTask['status'];
  tasks: KanbanTask[];
}
interface StatusOption {
  label: string; value: KanbanTask['status'];
}

@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule,
    ButtonModule, DatePickerModule, ConfirmDialogModule, DialogModule,
    InputTextModule, InputTextarea, SelectModule, SplitterModule,
    ToastModule, TooltipModule, ProgressBarModule,
    // modal logs
    HttpClientModule, CardModule, ChartModule, TableModule, TagModule
  ],
  providers: [ConfirmationService, MessageService, DatePipe],
  templateUrl: './task-list.component.html',
  styleUrls: ['./task-list.component.css']
})
export class TaskListComponent implements OnInit {
  // ===== Tasks =====
  taskForm: FormGroup;
  kanbanBoard: KanbanColumn[] = [];
  draggedTask: KanbanTask | null = null;

  showTaskDialog = false;
  showEditDialog = false;
  editingTask: KanbanTask | null = null;
  isLoading = false;

  statusOptions: StatusOption[] = [
    { label: 'In Progress', value: 'InProgress' },
    { label: 'Revision',    value: 'Revision' },
    { label: 'Completed',   value: 'Completed' },
    { label: 'Paused',      value: 'Paused' }
  ];

  // ===== Logs (modal) =====
  showLogsDialog = false;
  logsLoading = false;
  logsDate = ''; // YYYY-MM-DD
  logsSummary?: LogsSummary;
  logsRecent?: RecentLogs;

  statusBarData: any;
  statusBarOpts: any;
  familiesDonutData: any;
  familiesDonutOpts: any;

  // KPIs extra
  fastestLog: any | null = null;
  slowestLog: any | null = null;

  // Top/least servicios por consumo
  topServices: Array<{ servicio: string; count: number; avg_rt: number; min_rt: number; max_rt: number }> = [];
  leastServices: Array<{ servicio: string; count: number; avg_rt: number; min_rt: number; max_rt: number }> = [];

  constructor(
    private fb: FormBuilder,
    private tasksService: TasksService,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
    private authService: AuthService,
    private router: Router,
    private logsService: LogsService
  ) {
    this.taskForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      description: ['', [Validators.required]],
      deadline: [null, [Validators.required]],
      status: ['InProgress', [Validators.required]]
    });
  }

  ngOnInit(): void {
    const token =
      localStorage.getItem('access_token') ||
      localStorage.getItem('token') ||
      localStorage.getItem('auth_token');

    if (!token) {
      this.messageService.add({ severity: 'warn', summary: 'Sesión requerida', detail: 'Inicia sesión para ver tus tareas' });
      return;
    }
    this.loadTasks();
    // Los logs se cargan al abrir el modal (openLogs). Si quieres precargar:
    // this.loadLogs();
  }

  // ====== Logs (modal) ======
  openLogs(): void {
    this.showLogsDialog = true;
    this.loadLogs();
  }

  loadLogs(): void {
    this.logsLoading = true;

    // Resumen
    this.logsService.getSummary(this.logsDate ? { date: this.logsDate } : {}).subscribe({
      next: (sum) => {
        this.logsSummary = sum;
        this.buildLogCharts(sum);

        // Construir filas por servicio para top/least
        const byService = (sum?.by_service || {}) as Record<string, any>;
        const rows = Object.entries(byService).map(([servicio, v]: any) => ({
          servicio,
          count: v.count ?? 0,
          avg_rt: v.avg_rt ?? 0,
          min_rt: v.min_rt ?? 0,
          max_rt: v.max_rt ?? 0
        }));
        this.topServices   = [...rows].sort((a, b) => b.count - a.count).slice(0, 5);
        this.leastServices = [...rows].sort((a, b) => a.count - b.count).slice(0, 5);
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Logs', detail: 'No se pudo cargar el resumen' }),
      complete: () => (this.logsLoading = false)
    });

    // Últimos logs (para fastest/slowest y tabla)
    this.logsService.getRecent(this.logsDate ? { date: this.logsDate, limit: 50 } : { limit: 50 })
      .subscribe({
        next: (rec) => {
          this.logsRecent = rec;
          const logs = (rec?.logs || []) as Array<any>;
          if (logs.length) {
            const byRTAsc  = [...logs].sort((a, b) => (a.response_time_seconds ?? 0) - (b.response_time_seconds ?? 0));
            const byRTDesc = [...logs].sort((a, b) => (b.response_time_seconds ?? 0) - (a.response_time_seconds ?? 0));
            this.fastestLog = byRTAsc[0] ?? null;
            this.slowestLog = byRTDesc[0] ?? null;
          } else {
            this.fastestLog = this.slowestLog = null;
          }
        },
        error: () => this.messageService.add({ severity: 'error', summary: 'Logs', detail: 'No se pudieron cargar los últimos logs' })
      });
  }

 private buildLogCharts(sum: LogsSummary): void {
  // ----- Barra por status code (orden numérico) -----
  const labels = Object.keys(sum?.status_counts || {}).sort((a, b) => (+a) - (+b));
  const values = labels.map(k => (sum?.status_counts as any)?.[k] || 0);

  this.statusBarData = {
    labels,
    datasets: [{
      label: 'Requests por Status',
      data: values,
      backgroundColor: 'rgba(54, 162, 235, 0.6)',
      borderColor: 'rgba(54, 162, 235, 1)',
      borderWidth: 1
    }]
  };

  this.statusBarOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
  };

  // ----- Dona por tipos de respuesta (etiquetas claras) -----
  const fam = sum?.status_families || { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, other: 0 };

  const donutLabels = [
    'Éxito (2xx)',
    'Redirección (3xx)',
    'Error del cliente (4xx)',
    'Error del servidor (5xx)',
    'Otros'
  ];
  const donutValues = [
    (fam as any)['2xx'] || 0,
    (fam as any)['3xx'] || 0,
    (fam as any)['4xx'] || 0,
    (fam as any)['5xx'] || 0,
    (fam as any)['other'] || 0
  ];

  this.familiesDonutData = {
    labels: donutLabels,
    datasets: [{
      data: donutValues,
      // Colores más semánticos
      backgroundColor: ['#22c55e', '#fde047', '#fb923c', '#ef4444', '#94a3b8']
    }]
  };

  this.familiesDonutOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
      tooltip: {
        callbacks: {
          label: (ctx: any) => `${ctx.label}: ${ctx.parsed}`
        }
      }
    }
  };
}

  // ====== Tasks ======
  loadTasks(): void {
    this.isLoading = true;
    this.tasksService.getTasks().subscribe({
      next: (res) => {
        const tasks: Task[] = res.tasks ?? [];
        this.kanbanBoard = this.groupTasksByStatus(tasks);
        this.isLoading = false;
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err.message || 'No se pudieron cargar las tareas' });
        this.isLoading = false;
      }
    });
  }

  groupTasksByStatus(tasks: Task[]): KanbanColumn[] {
    const columns: Record<KanbanTask['status'], KanbanTask[]> = {
      InProgress: [], Revision: [], Completed: [], Paused: []
    };
    tasks.forEach((t) => {
      const status = (t.status || 'InProgress') as KanbanTask['status'];
      columns[status]?.push({
        id: t.id!, name: t.name, description: t.description,
        create_at: t.create_at ?? new Date().toISOString(),
        deadline: t.deadline, status, color: this.getColorForStatus(status)
      });
    });
    return [
      { header: 'In Progress', status: 'InProgress', tasks: columns.InProgress },
      { header: 'Revision',    status: 'Revision',   tasks: columns.Revision },
      { header: 'Completed',   status: 'Completed',  tasks: columns.Completed },
      { header: 'Paused',      status: 'Paused',     tasks: columns.Paused }
    ];
  }

  trackCol = (_: number, col: KanbanColumn) => col.status;
  trackTask = (_: number, task: KanbanTask) => task.id;

  getColorForStatus(status: KanbanTask['status']): string {
    switch (status) {
      case 'InProgress': return 'blue';
      case 'Revision':   return 'orange';
      case 'Completed':  return 'green';
      case 'Paused':     return 'gray';
      default:           return 'gray';
    }
  }
  getTaskColor(color: string) {
    return {
      'task-blue': color === 'blue',
      'task-green': color === 'green',
      'task-gray': color === 'gray',
      'task-red': color === 'red',
      'task-orange': color === 'orange'
    };
  }

  // Dialogs
  openNewTaskDialog(): void {
    this.taskForm.reset();
    this.taskForm.patchValue({ status: 'InProgress', deadline: null });
    this.taskForm.markAsPristine();
    this.taskForm.markAsUntouched();
    this.editingTask = null;
    this.showTaskDialog = true;
  }
  editTask(task: KanbanTask): void {
    this.editingTask = task;
    this.taskForm.patchValue({
      name: task.name,
      description: task.description,
      deadline: new Date(task.deadline),
      status: task.status
    });
    this.showEditDialog = true;
  }
  cancelDialog(): void {
    this.showTaskDialog = false;
    this.showEditDialog = false;
    this.editingTask = null;
    this.taskForm.reset();
  }

  // CRUD
  saveTask(): void {
    if (this.taskForm.invalid) { this.markTouched(this.taskForm); return; }
    const v = this.taskForm.value;
    const deadlineISO = v.deadline instanceof Date ? v.deadline.toISOString() : (v.deadline as string);
    const taskData: Task = {
      name: (v.name || '').trim(),
      description: (v.description || '').trim(),
      deadline: deadlineISO!,
      status: v.status as Task['status']
    };
    this.isLoading = true;

    if (this.editingTask) {
      this.tasksService.updateTask(this.editingTask.id, taskData).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Tarea actualizada' });
          this.showEditDialog = false;
          this.isLoading = false;
          this.loadTasks();
          this.loadLogs();
        },
        error: (e) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: e.message || 'No se pudo actualizar' });
          this.isLoading = false;
        }
      });
    } else {
      this.tasksService.createTask(taskData).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Tarea creada' });
          this.showTaskDialog = false;
          this.isLoading = false;
          this.loadTasks();
          this.loadLogs();
        },
        error: (e) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: e.message || 'No se pudo crear' });
          this.isLoading = false;
        }
      });
    }
  }

  deleteTask(task: KanbanTask): void {
    this.confirmationService.confirm({
      message: `¿Eliminar la tarea "${task.name}"?`,
      header: 'Confirmar',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      accept: () => {
        this.isLoading = true;
        this.tasksService.deleteTask(task.id).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Tarea eliminada' });
            const col = this.kanbanBoard.find(c => c.status === task.status);
            if (col) col.tasks = col.tasks.filter(t => t.id !== task.id);
            this.isLoading = false;
            this.loadLogs();
          },
          error: (e) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: e.message || 'No se pudo eliminar' });
            this.isLoading = false;
          }
        });
      }
    });
  }

  // Logout
  logout(): void {
    this.confirmationService.confirm({
      message: '¿Seguro que quieres cerrar sesión?',
      header: 'Cerrar sesión',
      icon: 'pi pi-sign-out',
      acceptLabel: 'Sí, salir',
      rejectLabel: 'Cancelar',
      accept: () => {
        this.authService.logout();
        this.messageService.add({ severity: 'info', summary: 'Sesión cerrada', detail: 'Has cerrado sesión.' });
        this.router.navigate(['/auth/login']);
      }
    });
  }

  // Drag & drop
  onDragStart(event: DragEvent, task: KanbanTask): void {
    this.draggedTask = task;
    event.dataTransfer?.setData('text/plain', task.id.toString());
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }
  onDrop(event: DragEvent, targetColumn: KanbanColumn): void {
    event.preventDefault();
    if (!this.draggedTask) return;

    const sourceColumn = this.kanbanBoard.find(col => col.tasks.some(t => t.id === this.draggedTask!.id));
    if (!sourceColumn || sourceColumn.status === targetColumn.status) { this.draggedTask = null; return; }

    const movingTask = this.draggedTask;
    this.tasksService.updateTaskStatus(movingTask.id, targetColumn.status).subscribe({
      next: () => {
        const idx = sourceColumn!.tasks.findIndex(t => t.id === movingTask.id);
        if (idx > -1) sourceColumn!.tasks.splice(idx, 1);
        movingTask.status = targetColumn.status;
        movingTask.color = this.getColorForStatus(targetColumn.status);
        targetColumn.tasks.unshift(movingTask);
        this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Estado de tarea actualizado' });
        this.draggedTask = null;
        this.loadLogs();
      },
      error: (e) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: e.message || 'No se pudo actualizar' });
        this.draggedTask = null;
      }
    });
  }
  onDragEnd(): void { this.draggedTask = null; }

  // Utils
  private markTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => formGroup.get(key)?.markAsTouched());
  }
  getErrorMessage(controlName: string): string {
    const control = this.taskForm.get(controlName);
    if (control?.hasError('required')) return `${this.label(controlName)} es requerido`;
    if (control?.hasError('minlength')) return `${this.label(controlName)} debe tener al menos ${control.errors?.['minlength']?.requiredLength} caracteres`;
    return '';
  }
  private label(controlName: string): string {
    const labels: Record<string, string> = { name: 'Nombre', description: 'Descripción', deadline: 'Fecha límite', status: 'Estado' };
    return labels[controlName] || controlName;
  }
  get isFormValid(): boolean { return this.taskForm.valid; }
}
