import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';

@Component({
  selector: 'app-stock-dashboard',
  imports: [CommonModule, TableModule],
  templateUrl: './stock-dashboard.html',
  styleUrl: './stock-dashboard.css',
})
export class StockDashboard {
  private http = inject(HttpClient);
  private router = inject(Router);

  products = signal<any[]>([]);
  lowStock = signal<any[]>([]);
  sales = signal<any[]>([]);
  errorMessage = '';
  receiveError = '';

  skuCount = computed(() => this.products().length);
  unitsOnHand = computed(() =>
    this.products().reduce((sum, p) => sum + (Number(p.quantity) || 0), 0)
  );
  lowStockCount = computed(() => this.lowStock().length);
  todaysSalesTotal = computed(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return this.sales()
      .filter((sale) => new Date(sale.tran_Date) >= start)
      .reduce((sum, sale) => sum + Number(sale.price) * Number(sale.quantity), 0);
  });

  constructor() {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.errorMessage = '';
    this.http.get<any[]>('/api/Product/GetAllProducts').subscribe({
      next: (data) => this.products.set(data ?? []),
      error: () => {
        this.errorMessage = 'Failed to load products.';
      },
    });

    this.http.get<any[]>('/api/Product/LowStock').subscribe({
      next: (data) => this.lowStock.set(data ?? []),
      error: () => {
        this.errorMessage = 'Failed to load low-stock products.';
      },
    });

    this.http.get<any[]>('/api/Transactions/GetAll').subscribe({
      next: (data) => this.sales.set(data ?? []),
      error: () => {
        this.errorMessage = 'Failed to load sales history.';
      },
    });
  }

  editProduct(product: any) {
    this.router.navigate(['/Product', product.id]);
  }

  receiveStock(product: any) {
    const input = prompt(`Receive stock for "${product.name}". Enter quantity:`, '1');
    if (input == null) {
      return;
    }

    const delta = Number(input);
    if (!Number.isInteger(delta) || delta <= 0) {
      this.receiveError = 'Enter a whole number greater than zero.';
      return;
    }

    this.receiveError = '';
    this.http
      .post('/api/Product/AdjustStock', {
        productId: product.id,
        delta,
        reason: 'Receive stock',
      })
      .subscribe({
        next: () => this.loadDashboard(),
        error: (err) => {
          this.receiveError =
            err.error?.message ?? 'Failed to receive stock.';
        },
      });
  }
}
