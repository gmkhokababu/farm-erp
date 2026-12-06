import { Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TransactionItem } from '../../../core/models/erp.model';

@Component({
  selector: 'app-kpi-cards',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './kpi-cards.html'
})
export class KpiCards {
  transactions = input<TransactionItem[]>([]);

  totalIncome = computed(() =>
    this.transactions()
      .filter((t) => t.Type === 'Income')
      .reduce((sum, t) => sum + (Number(t.Amount) || 0), 0)
  );

  totalExpense = computed(() =>
    this.transactions()
      .filter((t) => t.Type === 'Expense')
      .reduce((sum, t) => sum + (Number(t.Amount) || 0), 0)
  );

  netProfitLoss = computed(() => this.totalIncome() - this.totalExpense());

  totalCapital = computed(() =>
    this.transactions()
      .filter((t) => t.Type === 'Capital/Asset')
      .reduce((sum, t) => sum + (Number(t.Amount) || 0), 0)
  );
}