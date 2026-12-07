import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ApiResponse, AuthPayload } from '../models/erp.model';

@Injectable({ providedIn: 'root' })
export class ApiService {
  /**
   * POST as text/plain so the browser does not send a CORS pre-flight
   * (Apps Script web apps cannot answer OPTIONS requests).
   */
  async post<T = unknown>(action: string, data: unknown, auth?: AuthPayload | null): Promise<ApiResponse<T>> {
    try {
      const res = await fetch(environment.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, auth: auth ?? null, data: data ?? {} }),
        redirect: 'follow'
      });
      if (!res.ok) {
        return { status: 'error', code: 'HTTP_' + res.status, message: `Server responded with ${res.status}.` };
      }
      const text = await res.text();
      try {
        return JSON.parse(text) as ApiResponse<T>;
      } catch {
        return { status: 'error', code: 'BAD_RESPONSE', message: 'The server returned an unexpected response. Check the Web App deployment (access: Anyone).' };
      }
    } catch {
      return { status: 'error', code: 'NETWORK', message: 'Network error. Check your connection and the apiUrl in environment.ts.' };
    }
  }
}
