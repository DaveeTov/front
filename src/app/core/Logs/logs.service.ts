import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

const API_BASE = (window as any).__API_BASE__ || 'https://api-gateway-9zlp.onrender.com'; // <-- pon tu URL

export interface LogsSummary {
  total_logs: number;
  status_counts: Record<string, number>;
  status_families: { '2xx': number; '3xx': number; '4xx': number; '5xx': number; other: number };
  response_time: { avg: number; min: number; max: number };
  by_service: Record<string, { count: number; avg_rt: number; min_rt: number; max_rt: number }>;
  most_used_api?: any;
  least_used_api?: any;
  fastest_api?: any;
  slowest_api?: any;
}

export interface RecentLogs {
  count: number;
  logs: Array<{
    timestamp: string;
    method: string;
    path: string;
    servicio: string;
    usuario?: string;
    ip?: string;
    status_code: number;
    response_time_seconds: number;
  }>;
}

@Injectable({ providedIn: 'root' })
export class LogsService {
  private http = inject(HttpClient);

  getSummary(opts: { date?: string; start?: string; end?: string } = {}): Observable<LogsSummary> {
    let params = new HttpParams();
    if (opts.date)  params = params.set('date', opts.date);
    if (opts.start) params = params.set('start', opts.start);
    if (opts.end)   params = params.set('end', opts.end);
    return this.http.get<LogsSummary>(`${API_BASE}/logs/summary`, { params });
  }

  getRecent(opts: { date?: string; limit?: number } = {}): Observable<RecentLogs> {
    let params = new HttpParams();
    if (opts.date)  params = params.set('date', opts.date);
    if (opts.limit) params = params.set('limit', String(opts.limit));
    return this.http.get<RecentLogs>(`${API_BASE}/logs/recent`, { params });
  }
}
