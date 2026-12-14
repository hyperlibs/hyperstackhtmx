import { describe, test, expect } from 'bun:test';
import { FlashDatabase, HxFlash } from '../src/htmx-flash';
import { parseMxDataRows } from '../src/mx-table';

describe('HxFlash In-Memory Search Engine', () => {
  const sampleData = [
    { id: 1, name: 'MacBook Pro 16', category: 'Laptops', price: 2499 },
    { id: 2, name: 'Dell XPS 15', category: 'Laptops', price: 1899 },
    { id: 3, name: 'Sony WH-1000XM5', category: 'Audio', price: 399 },
    { id: 4, name: 'Keychron Q1 Pro', category: 'Keyboards', price: 199 }
  ];

  test('exact search', () => {
    const db = new FlashDatabase('products', sampleData);
    const res = db.query({ search: 'Sony' });
    expect(res.total).toBe(1);
    expect(res.results[0].raw.name).toBe('Sony WH-1000XM5');
  });

  test('fuzzy search with typo tolerance', () => {
    const db = new FlashDatabase('products', sampleData);
    const res = db.query({ search: 'Macbok' }); // typo
    expect(res.total).toBeGreaterThan(0);
    expect(res.results[0].raw.name).toBe('MacBook Pro 16');
  });

  test('multi-column filter', () => {
    const db = new FlashDatabase('products', sampleData);
    const res = db.query({ filters: { category: 'Laptops' } });
    expect(res.total).toBe(2);
  });

  test('sorting', () => {
    const db = new FlashDatabase('products', sampleData);
    const res = db.query({ sortField: 'price', sortDir: 'asc' });
    expect(res.results[0].raw.price).toBe(199);
    expect(res.results[res.results.length - 1].raw.price).toBe(2499);
  });

  test('loads normalized .mx rows directly into FlashDatabase', () => {
    const mx = `## Drugs
| name | stock | price | _search |
| --- | --- | --- | --- |
| Calpol 500mg | 150 Units | ₹45.00 | calpol 500mg fever |
| Dolo 650mg | Out of Stock | ₹30.50 | dolo 650mg pain |
`;
    const rows = parseMxDataRows(mx, 'text/mx');
    const db = HxFlash.load('mx_drugs', rows);
    const match = db.query({ search: 'dolo' });
    expect(match.total).toBe(1);
    expect(match.results[0].raw.name).toBe('Dolo 650mg');
    expect(match.results[0].raw.stock).toBe('Out of Stock');
  });
});
