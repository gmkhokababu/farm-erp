import { Component, computed, inject } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ErpService } from '../../core/services/erp.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-overview',
  imports: [DecimalPipe, RouterLink, NgClass],
  templateUrl: './overview.component.html'
})
export class OverviewComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  recent = computed(() => [...this.erp.transactions()].sort((a, b) => b.Date.localeCompare(a.Date)).slice(0, 7));

  upcomingLeases = computed(() =>
    this.erp.land().filter(l => l.Payment_Alert_Status === 'OVERDUE' || l.Payment_Alert_Status === 'DUE SOON')
  );

  /** Income vs expense for the last 6 months (CSS bars, no chart library needed). */
  months = computed(() => {
    const map = new Map<string, { inc: number; exp: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      map.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, { inc: 0, exp: 0 });
    }
    for (const t of this.erp.transactions()) {
      const m = map.get(t.Month_Year || t.Date.slice(0, 7));
      if (!m) continue;
      if (t.Type === 'Income') m.inc += Number(t.Amount) || 0;
      else if (t.Type === 'Expense' && t.Category !== 'Investor Withdrawal') m.exp += Number(t.Amount) || 0;
    }
    const rows = [...map.entries()].map(([key, v]) => ({ key, ...v }));
    const max = Math.max(1, ...rows.map(r => Math.max(r.inc, r.exp)));
    return rows.map(r => ({ ...r, incPct: (r.inc / max) * 100, expPct: (r.exp / max) * 100 }));
  });

  projectsPnl = computed(() => [...this.erp.projects()].sort((a, b) => Number(b.Net_Profit_Loss) - Number(a.Net_Profit_Loss)).slice(0, 6));
}
