// src/app/pages/dash-logs/dash-logs.component.ts
import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms'; // ✅ Necesario para [(ngModel)]

// PrimeNG (NgModules)
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressBarModule } from 'primeng/progressbar';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';

import { LogsService, LogsSummary, RecentLogs } from '../../core/Logs/logs.service';

@Component({
  selector: 'app-dash-logs',
  standalone: true,
  imports: [
    CommonModule,
    HttpClientModule,
    FormsModule, // ✅ Importado aquí
    CardModule,
    TableModule,
    ChartModule,
    TagModule,
    ProgressBarModule,
    ButtonModule,
    InputTextModule
  ],
  templateUrl: './dash-logs.component.html',
  styleUrls: ['./dash-logs.component.css']
})
export class DashLogsComponent implements OnInit {
  private logsSrv = inject(LogsService);

  // filtros
  dateStr = ''; // YYYY-MM-DD (opcional)
  loading = false;

  // datos
  summary?: LogsSummary;
  recent?: RecentLogs;

  // chart data
  statusBarData: any;
  statusBarOpts: any;
  familiesDonutData: any;
  familiesDonutOpts: any;

  // tabla por servicio
  serviceRows: Array<{ servicio: string; count: number; avg_rt: number; min_rt: number; max_rt: number }> = [];

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading = true;
    this.logsSrv.getSummary(this.dateStr ? { date: this.dateStr } : {}).subscribe({
      next: (sum) => {
        this.summary = sum;
        this.buildCharts(sum);
        this.serviceRows = Object.entries(sum.by_service || {}).map(([k, v]) => ({
          servicio: k,
          ...(v as any)
        })).sort((a, b) => b.count - a.count);
      },
      error: (e) => console.error(e),
      complete: () => this.loading = false
    });

    this.logsSrv.getRecent(this.dateStr ? { date: this.dateStr, limit: 100 } : { limit: 100 }).subscribe({
      next: (rec) => this.recent = rec,
      error: (e) => console.error(e)
    });
  }

  private buildCharts(sum: LogsSummary): void {
    // Barras por status_code
    const labels = Object.keys(sum.status_counts || {}).sort();
    const values = labels.map(k => sum.status_counts[k]);

    this.statusBarData = {
      labels,
      datasets: [{ label: 'Requests por Status', data: values, borderWidth: 1 }]
    };
    this.statusBarOpts = {
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { enabled: true } },
      scales: { y: { beginAtZero: true } }
    };

    // Dona por familias 2xx/3xx/4xx/5xx/other
    const fam = sum.status_families || { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, other: 0 };
    const fLabels = ['2xx', '3xx', '4xx', '5xx', 'other'];
    const fValues = fLabels.map(k => (fam as any)[k] || 0);

    this.familiesDonutData = {
      labels: fLabels,
      datasets: [{ data: fValues }]
    };
    this.familiesDonutOpts = {
      responsive: true,
      plugins: { legend: { position: 'bottom' } }
    };
  }
}
