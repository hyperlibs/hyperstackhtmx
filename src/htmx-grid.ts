/** HTMX-GRID — Enterprise Data Grid & MetaGrid Component */
import { parseFxPolicy, parseMxDataRows } from './mx-table';

export interface CellDirectives {
  mode?: 'single' | 'multi';
  maxTags?: number;
  readOnly?: boolean;
  mask?: 'currency' | 'obfuscate' | 'status' | string;
  autoSave?: 'blur' | 'change' | 'manual';
  [key: string]: any;
}

export interface CellComponent {
  mount(cellEl: HTMLElement, col?: GridColumn): Record<string, HTMLElement>;
  update(refs: Record<string, HTMLElement>, value: any, row?: any, col?: GridColumn): void;
}

export interface GridColumn {
  field: string;
  header: string;
  compid?: string;
  coltyp?: string;
  directives?: CellDirectives;
  width?: number;
  minWidth?: number;
  pinned?: 'left' | 'right';
  sortable?: boolean;
  editable?: boolean;
  formatter?: (val: any, row: any) => string;
}

export const CellRegistry: Record<string, CellComponent> = {
  text: {
    mount(cellEl) {
      cellEl.className = 'grid-cell flex items-center px-2.5 h-full w-full select-text truncate text-xs';
      const span = document.createElement('span');
      span.className = 'truncate';
      cellEl.appendChild(span);
      return { text: span };
    },
    update(refs, val) {
      refs.text.textContent = val !== undefined && val !== null ? String(val) : '';
    }
  },

  metatext: {
    mount(cellEl) {
      cellEl.classList.add('grid-cell', 'hs-metatext', 'flex', 'flex-col', 'justify-between', 'h-full', 'w-full', 'bg-background', 'select-none', 'overflow-hidden');
      
      const topRow = document.createElement('div');
      topRow.className = 'flex justify-between px-2 h-[12px] text-[8px] font-mono uppercase bg-muted/40 border-b border-border leading-none items-center';
      const topL = document.createElement('span');
      topL.className = 'slot-top-l text-muted-foreground truncate';
      const topR = document.createElement('span');
      topR.className = 'slot-top-r text-right font-bold text-indigo-500 font-mono truncate';
      topRow.appendChild(topL);
      topRow.appendChild(topR);

      const midRow = document.createElement('div');
      midRow.className = 'px-2 h-[16px] flex items-center bg-background leading-none';
      const hero = document.createElement('span');
      hero.className = 'slot-hero text-[11px] font-bold text-foreground truncate';
      midRow.appendChild(hero);

      const botRow = document.createElement('div');
      botRow.className = 'flex justify-between px-2 h-[12px] text-[8px] font-mono uppercase bg-muted/40 border-t border-border leading-none items-center';
      const botL = document.createElement('span');
      botL.className = 'slot-bot-l truncate';
      const botR = document.createElement('span');
      botR.className = 'slot-bot-r text-right font-mono truncate';
      botRow.appendChild(botL);
      botRow.appendChild(botR);

      cellEl.appendChild(topRow);
      cellEl.appendChild(midRow);
      cellEl.appendChild(botRow);

      return { topL, topR, hero, botL, botR };
    },
    update(refs, val) {
      if (Array.isArray(val)) {
        refs.topL.textContent = val[0] || '';
        refs.topR.textContent = val[1] || '';
        refs.hero.textContent = val[2] || '';
        refs.botL.textContent = val[3] || '';
        refs.botR.textContent = val[4] || '';
      } else if (typeof val === 'object' && val !== null) {
        refs.topL.textContent = val.topL || val.category || '';
        refs.topR.textContent = val.topR || val.code || '';
        refs.hero.textContent = val.hero || val.title || val.name || '';
        refs.botL.textContent = val.botL || val.net || '';
        refs.botR.textContent = val.botR || val.status || '';
      } else {
        refs.hero.textContent = val !== undefined && val !== null ? String(val) : '';
      }
    }
  },

  dropdown: {
    mount(cellEl, col) {
      cellEl.className = 'grid-cell h-full w-full bg-background focus-within:ring-2 focus-within:ring-primary focus-within:ring-inset';
      const select = document.createElement('select');
      select.className = 'status-dropdown h-full w-full text-xs font-semibold bg-transparent border-0 rounded-none px-2 text-foreground focus:outline-none cursor-pointer';
      select.innerHTML = `
        <option value="transit">● In Transit</option>
        <option value="pending">● Pending</option>
        <option value="delivered">● Delivered</option>
        <option value="hold">● On Hold</option>
        <option value="paid">● Paid</option>
        <option value="active">● Active</option>
      `;
      cellEl.appendChild(select);
      return { select };
    },
    update(refs, val, row, col) {
      const select = refs.select as HTMLSelectElement;
      select.disabled = Boolean(col?.directives?.readOnly);
      select.value = val !== undefined && val !== null ? String(val).toLowerCase() : '';
      const lower = String(val).toLowerCase();
      select.classList.remove('text-emerald-500', 'text-amber-500', 'text-rose-500', 'text-indigo-400');
      if (lower.includes('transit') || lower.includes('deliver') || lower.includes('paid') || lower.includes('active')) {
        select.classList.add('text-emerald-500');
      } else if (lower.includes('pend') || lower.includes('hold') || lower.includes('wait')) {
        select.classList.add('text-amber-500');
      } else if (lower.includes('cancel') || lower.includes('fail') || lower.includes('error')) {
        select.classList.add('text-rose-500');
      }
    }
  },

  checkbox: {
    mount(cellEl) {
      cellEl.className = 'grid-cell flex items-center justify-center h-full w-full cursor-pointer hover:bg-accent/20';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'w-4 h-4 rounded border-input accent-primary cursor-pointer';
      cellEl.appendChild(input);
      return { input };
    },
    update(refs, val) {
      (refs.input as HTMLInputElement).checked = Boolean(val);
    }
  },

  chipsui: {
    mount(cellEl) {
      cellEl.className = 'grid-cell flex items-center px-2 gap-1.5 h-full w-full bg-background overflow-hidden';
      const container = document.createElement('div');
      container.className = 'flex items-center gap-1 overflow-x-auto w-full';
      cellEl.appendChild(container);
      return { container };
    },
    update(refs, val, row, col) {
      const container = refs.container;
      container.innerHTML = '';
      const tags = Array.isArray(val) ? val : (typeof val === 'string' && val ? val.split(',') : []);
      const isSingleMode = col?.directives?.mode === 'single';

      tags.forEach((tag: string, idx: number) => {
        const trimmed = tag.trim();
        if (!trimmed) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.tag = trimmed;
        const isSelected = idx === 0 || !isSingleMode;
        btn.className = `chip px-1.5 py-0.5 rounded text-[9px] font-mono font-bold transition-all cursor-pointer ${
          isSelected 
            ? 'bg-primary text-primary-foreground' 
            : 'bg-muted text-muted-foreground hover:bg-accent'
        }`;
        btn.textContent = trimmed;
        container.appendChild(btn);
      });
    }
  },

  date: {
    mount(cellEl) {
      cellEl.className = 'grid-cell flex items-center justify-end px-3 h-full w-full font-mono text-[11px] text-muted-foreground';
      const span = document.createElement('span');
      cellEl.appendChild(span);
      return { date: span };
    },
    update(refs, val) {
      refs.date.textContent = val !== undefined && val !== null ? String(val) : '';
    }
  },

  'mono-text': {
    mount(el) {
      el.className = 'grid-cell flex items-center px-2 h-full w-full font-mono font-bold text-[11px] text-blue-700 truncate';
      const s = document.createElement('span');
      el.appendChild(s);
      return { text: s };
    },
    update(refs, val) { refs.text.textContent = val ?? ''; }
  },

  currency: {
    mount(el) {
      el.className = 'grid-cell flex items-center justify-end px-2 h-full w-full font-mono text-[11px] tabular-nums';
      const s = document.createElement('span');
      el.appendChild(s);
      return { amount: s };
    },
    update(refs, val) {
      const n = Number(val);
      refs.amount.textContent = Number.isFinite(n) ? n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (val ?? '-');
      refs.amount.className = n < 0 ? 'text-rose-600 font-semibold' : '';
    }
  },

  'status-badge': {
    mount(el) {
      el.className = 'grid-cell flex items-center justify-center px-2 h-full w-full';
      const b = document.createElement('span');
      el.appendChild(b);
      return { badge: b };
    },
    update(refs, val) {
      const s = String(val || 'Active');
      refs.badge.textContent = s;
      refs.badge.className = `px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${/active|paid|deliver|cleared/i.test(s) ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-300'}`;
    }
  }
};

CellRegistry['txt'] = CellRegistry['text'];
CellRegistry['mtxt'] = CellRegistry['metatext'];
CellRegistry['chips'] = CellRegistry['chipsui'];
CellRegistry['chk'] = CellRegistry['checkbox'];
CellRegistry['select'] = CellRegistry['dropdown'];

export interface GridOptions {
  columns: GridColumn[];
  data: any[];
  rowHeight?: number;
  selectable?: boolean;
  exportable?: boolean;
}

export class EnterpriseDataGrid {
  container: HTMLElement;
  columns: GridColumn[] = [];
  data: any[] = [];
  filteredData: any[] = [];
  selectedIds = new Set<string | number>();
  sortField: string | null = null;
  sortDir: 'asc' | 'desc' = 'asc';
  rowHeight: number = 40;
  threshold: number = 0;
  remoteUrl: string = '';
  lastQuery: string = '';
  totalServerCount: number = 0;
  activeCell: { rowIdx: number; colIdx: number } | null = null;

  private tableHeaderEl!: HTMLElement;
  private tableBodyEl!: HTMLElement;
  private topSpacerEl!: HTMLElement;
  private bottomSpacerEl!: HTMLElement;
  private bulkBarEl!: HTMLElement;
  private rowTemplate: HTMLTemplateElement | null = null;
  private customToolbar: HTMLElement | null = null;
  private isTicking = false;

  constructor(container: HTMLElement, options?: Partial<GridOptions>) {
    this.container = container;
    this.rowHeight = options?.rowHeight || parseInt(container.getAttribute('hx-grid-row-height') || '40', 10);
    this.threshold = parseInt(container.getAttribute('hx-grid-threshold') || '0', 10) || 0;
    this.remoteUrl = container.getAttribute('hx-grid-src') || '';
    this.rowTemplate = container.querySelector('template[hx-grid-row]') as HTMLTemplateElement | null;
    this.customToolbar = container.querySelector('[hx-grid-toolbar]') as HTMLElement | null;
    this.columns = options?.columns || [];
    this.data = options?.data || [];
    this.filteredData = [...this.data];

    this.initDOM();
  }

  private initDOM(): void {
    this.container.innerHTML = '';
    this.container.className = 'hx-grid-wrapper rounded-xl border border-border bg-card shadow-sm flex flex-col overflow-hidden text-card-foreground outline-none';
    this.container.setAttribute('role', 'region');
    this.container.setAttribute('aria-label', 'Data Grid');

    // 1. Toolbar (Headless [hx-grid-toolbar] slot or Default Search, Filter, Export)
    const toolbar = this.customToolbar || document.createElement('div');
    if (!this.customToolbar) {
      toolbar.className = 'hx-grid-toolbar p-3 border-b border-border flex items-center justify-between gap-4 bg-muted/30';
      toolbar.innerHTML = `
      <div class="flex items-center gap-2 flex-1 max-w-sm">
        <input type="text" placeholder="Filter rows..." aria-label="Filter grid rows" class="hx-grid-search px-3 py-1.5 text-xs bg-background border border-input rounded-md w-full">
      </div>
      <div class="flex items-center gap-2">
        <button class="hx-grid-btn-csv px-3 py-1.5 text-xs font-medium bg-background border border-border rounded-md hover:bg-accent transition-colors">Export CSV</button>
        <span class="text-xs text-muted-foreground font-mono"><span class="hx-grid-count">${this.data.length}</span> rows</span>
      </div>
    `;
    }
    this.container.appendChild(toolbar);

    // Bind Search
    const searchInput = toolbar.querySelector('.hx-grid-search') as HTMLInputElement | null;
    if (searchInput) searchInput.addEventListener('input', (e: any) => this.filterData(e.target.value));

    // Bind CSV Export
    const csvBtn = toolbar.querySelector('.hx-grid-btn-csv') as HTMLButtonElement | null;
    if (csvBtn) csvBtn.addEventListener('click', () => this.exportCSV());

    // 2. Scroll Container (WAI-ARIA Grid)
    const scrollContainer = document.createElement('div');
    scrollContainer.className = 'hx-grid-scroll-container overflow-auto flex-1 max-h-[500px] relative focus:outline-none';
    scrollContainer.setAttribute('role', 'grid');
    scrollContainer.setAttribute('tabindex', '0');
    scrollContainer.setAttribute('aria-rowcount', String(this.data.length));
    scrollContainer.setAttribute('aria-colcount', String(this.columns.length + 1));

    // Table Header (WAI-ARIA row)
    this.tableHeaderEl = document.createElement('div');
    this.tableHeaderEl.className = 'hx-grid-header sticky top-0 z-20 flex bg-muted/80 backdrop-blur border-b border-border font-semibold text-xs text-foreground divide-x divide-border';
    this.tableHeaderEl.setAttribute('role', 'row');
    scrollContainer.appendChild(this.tableHeaderEl);

    // Spacers and Body
    this.topSpacerEl = document.createElement('div');
    this.bottomSpacerEl = document.createElement('div');
    this.tableBodyEl = document.createElement('div');
    this.tableBodyEl.className = 'hx-grid-body divide-y divide-border text-xs';
    this.tableBodyEl.setAttribute('role', 'rowgroup');

    scrollContainer.appendChild(this.topSpacerEl);
    scrollContainer.appendChild(this.tableBodyEl);
    scrollContainer.appendChild(this.bottomSpacerEl);
    this.container.appendChild(scrollContainer);

    // 3. Bulk Action Bar
    this.bulkBarEl = document.createElement('div');
    this.bulkBarEl.className = 'hx-grid-bulk-bar hidden p-2.5 bg-primary text-primary-foreground text-xs flex items-center justify-between';
    this.bulkBarEl.innerHTML = `
      <span><strong class="hx-grid-selected-count">0</strong> rows selected</span>
      <div class="flex gap-2">
        <button class="hx-grid-bulk-delete px-2.5 py-1 bg-destructive text-destructive-foreground rounded text-xs">Delete Selected</button>
        <button class="hx-grid-bulk-clear px-2.5 py-1 bg-background/20 hover:bg-background/30 rounded text-xs">Clear</button>
      </div>
    `;
    this.container.appendChild(this.bulkBarEl);

    // Bind scroll
    scrollContainer.addEventListener('scroll', () => {
      if (!this.isTicking) {
        this.isTicking = true;
        requestAnimationFrame(() => {
          this.renderVirtualRows(scrollContainer);
          this.isTicking = false;
        });
      }
    }, { passive: true });

    // Keyboard Navigation (WAI-ARIA Treegrid)
    scrollContainer.addEventListener('keydown', (e: KeyboardEvent) => this.handleKeyboardNav(e, scrollContainer));

    // Event Delegation: ChipsUI single vs multi selection and dropdown status change
    this.container.addEventListener('click', (e) => {
      const chip = (e.target as HTMLElement).closest('.chip') as HTMLElement;
      if (chip) {
        const cellEl = chip.closest('[role="gridcell"]') as HTMLElement;
        const colIdxAttr = cellEl?.getAttribute('data-col-idx');
        if (colIdxAttr !== null) {
          const col = this.columns[parseInt(colIdxAttr, 10)];
          const isSingle = col?.directives?.mode === 'single';
          if (isSingle) {
            cellEl.querySelectorAll('.chip').forEach(c => {
              c.className = 'chip px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-muted text-muted-foreground hover:bg-accent transition-all cursor-pointer';
            });
            chip.className = 'chip px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-primary text-primary-foreground transition-all cursor-pointer';
          } else {
            const isSelected = chip.classList.contains('text-primary-foreground') || chip.classList.contains('text-white');
            if (isSelected) {
              chip.className = 'chip px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-muted text-muted-foreground hover:bg-accent transition-all cursor-pointer';
            } else {
              chip.className = 'chip px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-primary text-primary-foreground transition-all cursor-pointer';
            }
          }
        }
      }
    });

    this.container.addEventListener('change', (e) => {
      const select = (e.target as HTMLElement).closest('.status-dropdown') as HTMLSelectElement;
      if (select) {
        const val = select.value.toLowerCase();
        select.classList.remove('text-emerald-500', 'text-amber-500', 'text-rose-500');
        if (val.includes('transit') || val.includes('deliver') || val.includes('paid') || val.includes('active')) {
          select.classList.add('text-emerald-500');
        } else if (val.includes('pend') || val.includes('hold') || val.includes('wait')) {
          select.classList.add('text-amber-500');
        } else if (val.includes('cancel') || val.includes('fail') || val.includes('error')) {
          select.classList.add('text-rose-500');
        }
      }
    });

    // Listen for server-pushed directives
    if (typeof window !== 'undefined') {
      window.addEventListener('hx-grid:directive', (e: any) => {
        if (e.detail && (!e.detail.gridId || e.detail.gridId === this.container.id)) {
          this.applyDirectives(e.detail.column, e.detail.directives);
        }
      });
    }

    this.renderHeader();
    this.renderVirtualRows(scrollContainer);
  }

  applyDirectives(columnField: string, directives: Partial<CellDirectives>): void {
    const col = this.columns.find(c => c.field === columnField);
    if (col) {
      col.directives = { ...(col.directives || {}), ...directives };
      const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
      if (scrollContainer) this.renderVirtualRows(scrollContainer);
    }
  }

  setColumns(cols: GridColumn[]): void {
    this.columns = cols;
    this.renderHeader();
    const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
    if (scrollContainer) this.renderVirtualRows(scrollContainer);
  }

  setData(data: any[]): void {
    this.data = data;
    this.filteredData = [...data];
    const countEl = this.container.querySelector('.hx-grid-count');
    if (countEl) countEl.textContent = String(data.length);
    const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
    if (scrollContainer) {
      scrollContainer.setAttribute('aria-rowcount', String(data.length));
      this.renderVirtualRows(scrollContainer);
    }
  }

  private shouldDelegateToServer(): boolean {
    const count = Math.max(this.data.length, this.totalServerCount);
    return this.threshold > 0 && count >= this.threshold && /^(https?:\/\/|\/)/.test(this.remoteUrl);
  }

  private async fetchRemoteQuery(): Promise<void> {
    const params = new URLSearchParams();
    if (this.lastQuery) params.set('q', this.lastQuery);
    if (this.sortField) {
      params.set('sort', this.sortField);
      params.set('dir', this.sortDir);
    }
    const sep = this.remoteUrl.includes('?') ? '&' : '?';
    const url = `${this.remoteUrl}${params.toString() ? sep + params.toString() : ''}`;
    this.container.setAttribute('data-grid-mode', 'server');
    this.container.dispatchEvent(new CustomEvent('hx-grid:server-query', {
      bubbles: true,
      detail: { url, q: this.lastQuery, sortField: this.sortField, sortDir: this.sortDir }
    }));

    try {
      const res = await fetch(url, { headers: { 'HX-Request': 'true', 'Accept': 'application/json' } });
      if (!res.ok) return;
      const rows = await res.json();
      if (Array.isArray(rows)) {
        this.filteredData = rows;
        const countEl = this.container.querySelector('.hx-grid-count');
        if (countEl) countEl.textContent = String(rows.length);
        const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
        if (scrollContainer) this.renderVirtualRows(scrollContainer);
      }
    } catch (e) {
      console.error('[htmx-grid] server-query failed:', e);
    }
  }

  private filterData(query: string): void {
    this.lastQuery = query.trim();
    if (this.shouldDelegateToServer()) {
      void this.fetchRemoteQuery();
      return;
    }
    this.container.setAttribute('data-grid-mode', 'client');
    const q = this.lastQuery.toLowerCase();
    if (!q) {
      this.filteredData = [...this.data];
    } else {
      this.filteredData = this.data.filter(row => {
        return Object.values(row).some(val => String(val).toLowerCase().includes(q));
      });
    }
    const countEl = this.container.querySelector('.hx-grid-count');
    if (countEl) countEl.textContent = String(this.filteredData.length);
    const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
    if (scrollContainer) this.renderVirtualRows(scrollContainer);
  }

  private renderHeader(): void {
    this.tableHeaderEl.innerHTML = '';

    // Checkbox Column (Pinned Left)
    const selectAllCol = document.createElement('div');
    selectAllCol.className = 'w-10 p-2 flex items-center justify-center sticky left-0 z-30 bg-muted/90 backdrop-blur';
    selectAllCol.setAttribute('role', 'columnheader');
    selectAllCol.innerHTML = '<input type="checkbox" aria-label="Select all rows" class="hx-grid-select-all rounded border-input">';
    const selectAllCheckbox = selectAllCol.querySelector('input')!;
    selectAllCheckbox.addEventListener('change', (e: any) => {
      if (e.target.checked) {
        this.filteredData.forEach(row => this.selectedIds.add(row.id || JSON.stringify(row)));
      } else {
        this.selectedIds.clear();
      }
      this.updateSelectionUI();
    });
    this.tableHeaderEl.appendChild(selectAllCol);

    // Data Columns with Drag & Drop Reordering & Pinning
    this.columns.forEach((col, idx) => {
      const colEl = document.createElement('div');
      colEl.draggable = true;
      colEl.setAttribute('role', 'columnheader');
      colEl.setAttribute('data-col-idx', String(idx));
      
      let pinnedClass = '';
      if (col.pinned === 'left') pinnedClass = 'sticky left-10 z-20 bg-muted/90 backdrop-blur';
      if (col.pinned === 'right') pinnedClass = 'sticky right-0 z-20 bg-muted/90 backdrop-blur';

      colEl.className = `p-2 flex-1 flex items-center justify-between select-none cursor-move hover:bg-accent/40 transition-colors relative group ${pinnedClass}`;
      colEl.style.minWidth = `${col.minWidth || 120}px`;
      if (col.width) colEl.style.width = `${col.width}px`;

      colEl.innerHTML = `
        <span class="truncate">${col.header}</span>
        <span class="hx-grid-sort-icon text-muted-foreground text-[10px] ml-1 opacity-0 group-hover:opacity-100 cursor-pointer">↕</span>
        <div class="hx-grid-resizer absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary z-10"></div>
      `;

      // Sort Click
      colEl.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).classList.contains('hx-grid-resizer')) return;
        this.sort(col.field);
      });

      // Drag & Drop Column Reorder
      colEl.addEventListener('dragstart', (e) => {
        e.dataTransfer?.setData('text/plain', String(idx));
      });

      colEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        colEl.classList.add('bg-primary/20');
      });

      colEl.addEventListener('dragleave', () => {
        colEl.classList.remove('bg-primary/20');
      });

      colEl.addEventListener('drop', (e) => {
        e.preventDefault();
        colEl.classList.remove('bg-primary/20');
        const fromIdx = parseInt(e.dataTransfer?.getData('text/plain') || '-1', 10);
        if (fromIdx !== -1 && fromIdx !== idx) {
          const movedCol = this.columns.splice(fromIdx, 1)[0];
          this.columns.splice(idx, 0, movedCol);
          this.renderHeader();
          const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
          if (scrollContainer) this.renderVirtualRows(scrollContainer);
        }
      });

      // Resize Drag Handle
      const resizer = colEl.querySelector('.hx-grid-resizer') as HTMLElement;
      this.bindResizer(resizer, colEl, col);

      this.tableHeaderEl.appendChild(colEl);
    });
  }

  private bindResizer(resizer: HTMLElement, colEl: HTMLElement, col: GridColumn): void {
    let startX = 0;
    let startWidth = 0;

    const onMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - startX;
      const newWidth = Math.max(col.minWidth || 60, startWidth + delta);
      col.width = newWidth;
      colEl.style.width = `${newWidth}px`;
      const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
      if (scrollContainer) this.renderVirtualRows(scrollContainer);
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    resizer.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      startX = e.clientX;
      startWidth = colEl.offsetWidth;
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    });
  }

  private sort(field: string): void {
    if (this.sortField === field) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortField = field;
      this.sortDir = 'asc';
    }

    if (this.shouldDelegateToServer()) {
      void this.fetchRemoteQuery();
      return;
    }

    this.filteredData.sort((a, b) => {
      const valA = a[field];
      const valB = b[field];
      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      const cmp = (typeof valA === 'number' && typeof valB === 'number')
        ? valA - valB
        : String(valA).localeCompare(String(valB));
      return this.sortDir === 'desc' ? -cmp : cmp;
    });

    const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
    if (scrollContainer) this.renderVirtualRows(scrollContainer);
  }

  private handleKeyboardNav(e: KeyboardEvent, scrollContainer: HTMLElement): void {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) return;

    if (!this.activeCell) {
      this.activeCell = { rowIdx: 0, colIdx: 0 };
    } else {
      if (e.key === 'ArrowDown') this.activeCell.rowIdx = Math.min(this.filteredData.length - 1, this.activeCell.rowIdx + 1);
      if (e.key === 'ArrowUp') this.activeCell.rowIdx = Math.max(0, this.activeCell.rowIdx - 1);
      if (e.key === 'ArrowRight') this.activeCell.colIdx = Math.min(this.columns.length - 1, this.activeCell.colIdx + 1);
      if (e.key === 'ArrowLeft') this.activeCell.colIdx = Math.max(0, this.activeCell.colIdx - 1);
    }

    // Scroll active cell into view
    const targetScroll = this.activeCell.rowIdx * this.rowHeight;
    if (targetScroll < scrollContainer.scrollTop || targetScroll > scrollContainer.scrollTop + scrollContainer.clientHeight - 80) {
      scrollContainer.scrollTop = targetScroll;
    }

    this.renderVirtualRows(scrollContainer);
  }

  private renderVirtualRows(scrollContainer: HTMLElement): void {
    const totalCount = this.filteredData.length;
    const scrollTop = scrollContainer.scrollTop;
    const viewportHeight = scrollContainer.clientHeight || 400;

    const buffer = 8;
    const startIndex = Math.max(0, Math.floor(scrollTop / this.rowHeight) - buffer);
    const endIndex = Math.min(totalCount, Math.ceil((scrollTop + viewportHeight) / this.rowHeight) + buffer);

    this.topSpacerEl.style.height = `${startIndex * this.rowHeight}px`;
    this.bottomSpacerEl.style.height = `${Math.max(0, (totalCount - endIndex) * this.rowHeight)}px`;

    const fragment = document.createDocumentFragment();

    for (let i = startIndex; i < endIndex; i++) {
      const row = this.filteredData[i];
      const rowId = row.id || JSON.stringify(row);
      const isSelected = this.selectedIds.has(rowId);

      // Headless <template hx-grid-row> override if supplied
      if (this.rowTemplate && this.rowTemplate.content.firstElementChild) {
        const clone = this.rowTemplate.content.firstElementChild.cloneNode(true) as HTMLElement;
        clone.setAttribute('role', 'row');
        clone.setAttribute('aria-rowindex', String(i + 1));
        clone.style.height = `${this.rowHeight}px`;
        clone.querySelectorAll('[data-field]').forEach((slot) => {
          const k = slot.getAttribute('data-field') || '';
          slot.textContent = row[k] !== undefined && row[k] !== null ? String(row[k]) : '';
        });
        fragment.appendChild(clone);
        continue;
      }

      const rowEl = document.createElement('div');
      rowEl.setAttribute('role', 'row');
      rowEl.setAttribute('aria-rowindex', String(i + 1));
      rowEl.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      rowEl.className = `hx-grid-row flex items-center divide-x divide-border transition-colors hover:bg-muted/40 ${isSelected ? 'bg-primary/10' : ''}`;
      rowEl.style.height = `${this.rowHeight}px`;

      // Checkbox Cell (Pinned Left)
      const checkCol = document.createElement('div');
      checkCol.setAttribute('role', 'gridcell');
      checkCol.className = 'w-10 p-2 flex items-center justify-center sticky left-0 z-10 bg-background/95 backdrop-blur';
      checkCol.innerHTML = `<input type="checkbox" aria-label="Select row ${i + 1}" class="rounded border-input" ${isSelected ? 'checked' : ''}>`;
      checkCol.querySelector('input')!.addEventListener('change', (e: any) => {
        if (e.target.checked) {
          this.selectedIds.add(rowId);
        } else {
          this.selectedIds.delete(rowId);
        }
        this.updateSelectionUI();
      });
      rowEl.appendChild(checkCol);

      // Data Cells
      this.columns.forEach((col, colIdx) => {
        const cellEl = document.createElement('div');
        cellEl.setAttribute('role', 'gridcell');
        cellEl.setAttribute('tabindex', '-1');
        cellEl.setAttribute('data-col-idx', String(colIdx));
        
        let pinnedClass = '';
        if (col.pinned === 'left') pinnedClass = 'sticky left-10 z-10 bg-background/95 backdrop-blur';
        if (col.pinned === 'right') pinnedClass = 'sticky right-0 z-10 bg-background/95 backdrop-blur';

        const isCellFocused = this.activeCell?.rowIdx === i && this.activeCell?.colIdx === colIdx;
        const focusClass = isCellFocused ? 'ring-2 ring-primary ring-inset bg-accent/40' : '';

        const compKey = col.compid || col.coltyp;
        const val = row[col.field];

        if (compKey && CellRegistry[compKey]) {
          const renderer = CellRegistry[compKey];
          cellEl.className = `grid-cell h-full flex-1 overflow-hidden p-0 m-0 ${pinnedClass} ${focusClass}`;
          cellEl.style.minWidth = `${col.minWidth || 120}px`;
          if (col.width) cellEl.style.width = `${col.width}px`;

          const refs = renderer.mount(cellEl, col);
          renderer.update(refs, val, row, col);
        } else if (col.formatter) {
          cellEl.className = `p-2 flex-1 truncate select-text text-xs flex items-center ${pinnedClass} ${focusClass}`;
          cellEl.style.minWidth = `${col.minWidth || 120}px`;
          if (col.width) cellEl.style.width = `${col.width}px`;
          cellEl.innerHTML = col.formatter(val, row);
        } else {
          cellEl.className = `p-2 flex-1 truncate select-text text-xs flex items-center ${pinnedClass} ${focusClass}`;
          cellEl.style.minWidth = `${col.minWidth || 120}px`;
          if (col.width) cellEl.style.width = `${col.width}px`;
          cellEl.textContent = val !== undefined && val !== null ? String(val) : '';

          // Inline Editing
          if (col.editable !== false) {
            cellEl.addEventListener('dblclick', () => {
              const input = document.createElement('input');
              input.type = 'text';
              input.value = row[col.field] || '';
              input.className = 'w-full px-1 py-0.5 text-xs bg-background border border-primary rounded';
              cellEl.innerHTML = '';
              cellEl.appendChild(input);
              input.focus();

              const save = () => {
                row[col.field] = input.value;
                cellEl.textContent = input.value;
              };
              input.addEventListener('blur', save, { once: true });
              input.addEventListener('keydown', (ke) => {
                if (ke.key === 'Enter') save();
                if (ke.key === 'Escape') cellEl.textContent = String(row[col.field]);
              });
            });
          }
        }

        rowEl.appendChild(cellEl);
      });

      fragment.appendChild(rowEl);
    }

    this.tableBodyEl.innerHTML = '';
    this.tableBodyEl.appendChild(fragment);
  }

  private updateSelectionUI(): void {
    const count = this.selectedIds.size;
    const countEl = this.bulkBarEl.querySelector('.hx-grid-selected-count')!;
    countEl.textContent = String(count);

    if (count > 0) {
      this.bulkBarEl.classList.remove('hidden');
    } else {
      this.bulkBarEl.classList.add('hidden');
    }

    const scrollContainer = this.container.querySelector('.hx-grid-scroll-container') as HTMLElement;
    if (scrollContainer) this.renderVirtualRows(scrollContainer);
  }

  exportCSV(filename = 'export.csv'): void {
    if (this.data.length === 0) return;

    const headers = this.columns.map(c => `"${c.header}"`).join(',');
    const rows = this.filteredData.map(row => {
      return this.columns.map(c => {
        const val = row[c.field];
        return `"${String(val !== undefined && val !== null ? val : '').replace(/"/g, '""')}"`;
      }).join(',');
    });

    const csvContent = [headers, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  }
}

function isFxPolicyUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.startsWith('{') || s.includes('\n')) return false;
  return s.endsWith('.fx') || s.startsWith('/') || s.startsWith('./') || s.startsWith('http://') || s.startsWith('https://');
}

export function parseFxConfig(el: HTMLElement): any {
  let cfg: any = {};
  const scriptEl = el.querySelector?.('script[type="text/fx"], script[data-fx]') as HTMLElement | null;
  const s = scriptEl?.textContent?.trim();
  const a = el.getAttribute('hx-fx')?.trim() || '';
  if (s) {
    cfg = parseFxPolicy(s);
  } else if (a) {
    if (isFxPolicyUrl(a)) cfg.fxUrl = a;
    else cfg = parseFxPolicy(a);
  }
  const m = el.getAttribute('mode');
  if (m) cfg.mode = m;
  cfg.features = { keyboard: true, editable: true, formulaBar: true, statusBar: true, ...cfg.features };
  return cfg;
}

export class MetaGridController {
  root: HTMLElement;
  config: any;
  activePane: 'browser' | 'master' | 'detail' | 'right' = 'master';
  cursor = { r: 0, c: 0 };
  detailCursor = { r: 0, c: 0 };
  pageIndex = 1;
  private onKey?: (e: KeyboardEvent) => void;
  private clickBound = false;
  private formulaBound = false;

  constructor(root: HTMLElement, config?: any) {
    this.root = root;
    this.config = config || parseFxConfig(root);
    this.init();
  }

  private q(sel: string, ctx: any = this.root): any { return ctx?.querySelector?.(sel) || null; }
  private qa(sel: string, ctx: any = this.root): any[] { return ctx?.querySelectorAll ? Array.from(ctx.querySelectorAll(sel)) : []; }

  private applyConfig(): void {
    this.applyPagination();

    const f = this.config.features || {};
    const fmlEl = this.q('[data-meta-formula]');
    const fmlWrap = fmlEl?.closest?.('div');
    if (fmlWrap) (fmlWrap as HTMLElement).style.display = f.formulaBar === false ? 'none' : '';

    if (this.onKey && f.keyboard === false) {
      this.root.removeEventListener?.('keydown', this.onKey);
      this.onKey = undefined;
    }
    if (!f.keyboard && !f.editable && !f.formulaBar) return;

    if (f.keyboard !== false && !this.onKey) {
      if (!this.root.hasAttribute('tabindex')) this.root.setAttribute('tabindex', '0');
      this.onKey = (e: KeyboardEvent) => this.handleKeyDown(e);
      this.root.addEventListener('keydown', this.onKey);
    }

    if (!this.clickBound) {
      this.clickBound = true;
      this.root.addEventListener('click', (e: any) => {
        const pg = e.target?.closest?.('[data-meta-page]');
        if (pg) {
          this.activePane = 'browser';
          this.qa('[data-meta-page]').forEach((n: any) => n.classList.remove('bg-[#ffeb9c]', 'font-bold', 'text-black'));
          pg.classList.add('bg-[#ffeb9c]', 'font-bold', 'text-black');
          this.root.dispatchEvent(new CustomEvent('hx-metagrid:page', { bubbles: true, detail: { pageId: pg.getAttribute('data-meta-page'), src: pg.getAttribute('hx-get') } }));
          return;
        }
        const td = e.target?.closest?.('td[data-cell]');
        if (td) {
          const pn = td.closest('[data-meta-pane]')?.getAttribute('data-meta-pane');
          this.activePane = pn === '2' ? 'detail' : (pn === '3' ? 'right' : 'master');
          this.selectCell(td, pn === '3' ? '3' : (pn === '2' ? '2' : '1'));
        }
      });
    }

    if (f.formulaBar !== false && !this.formulaBound) {
      this.formulaBound = true;
      fmlEl?.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter') { e.preventDefault(); this.commitFormula((e.target as HTMLInputElement).value); }
      });
    }
  }

  private init(): void {
    this.qa('[data-meta-scroll]').forEach((p: any) => {
      const m = p.getAttribute('data-meta-scroll') || 'auto';
      p.classList.add(m === 'none' ? 'overflow-hidden' : m === 'x' || m === 'hscroll' ? 'overflow-x-auto' : m === 'y' || m === 'vscroll' ? 'overflow-y-auto' : 'overflow-auto');
    });
    this.applyConfig();

    if (this.config.fxUrl && typeof fetch === 'function') {
      fetch(this.config.fxUrl)
        .then((r) => (r.ok ? r.text() : ''))
        .then((text) => {
          if (!text) return;
          const loaded = parseFxPolicy(text);
          this.config = {
            ...this.config,
            ...loaded,
            features: { ...this.config.features, ...(loaded.features || {}) },
            browser: { ...this.config.browser, ...(loaded.browser || {}) },
            pane1: { ...this.config.pane1, ...(loaded.pane1 || {}) },
            pane2: { ...this.config.pane2, ...(loaded.pane2 || {}) },
            pane3: { ...this.config.pane3, ...(loaded.pane3 || {}) },
          };
          this.applyConfig();
          this.root.dispatchEvent(new CustomEvent('hx-metagrid:fx-loaded', { bubbles: true, detail: this.config }));
        })
        .catch((e) => console.error('[htmx-grid]', this.config.fxUrl, e));
    }
  }

  applyPagination(page = this.pageIndex): void {
    this.pageIndex = Math.max(1, page);
    const p1 = this.config.pane1;
    if (!p1 || p1.pagination !== 'numbers') return;
    const sz = p1.pageSize || 25;
    const rows = this.getRows('[data-meta-pane="1"]');
    const tot = Math.max(1, Math.ceil(rows.length / sz));
    if (this.pageIndex > tot) this.pageIndex = tot;
    rows.forEach((tr, i) => { tr.style.display = i >= (this.pageIndex - 1) * sz && i < this.pageIndex * sz ? '' : 'none'; });
    const lbl = this.q('[data-meta-page-info]');
    if (lbl) lbl.textContent = `Page ${this.pageIndex} / ${tot}`;
  }

  private getRows(sel = '[data-meta-pane="1"]'): HTMLElement[] {
    return this.qa('tbody tr', this.q(sel) || this.root).filter((tr: any) => tr.style?.display !== 'none');
  }

  private paneSel(pane: boolean | '1' | '2' | '3' = false): string {
    if (pane === '3') return '[data-meta-pane="3"]';
    if (pane === '2' || pane === true) return '[data-meta-pane="2"]';
    return '[data-meta-pane="1"]';
  }
  private cellVal(td: HTMLElement): string { return td.getAttribute('data-val') ?? td.textContent?.trim() ?? ''; }

  private selectCell(td: HTMLElement, target: boolean | '1' | '2' | '3' = false): void {
    const isDtl = target === true || target === '2';
    const paneArg: '1' | '2' | '3' = target === '3' ? '3' : (isDtl ? '2' : '1');
    const sel = this.paneSel(paneArg), rows = this.getRows(sel), tr = td.closest('tr') as HTMLElement;
    const r = rows.indexOf(tr), c = tr ? this.qa('td[data-cell]', tr).indexOf(td) : -1;
    if (r < 0 || c < 0) return;
    if (paneArg !== '1') this.detailCursor = { r, c }; else this.cursor = { r, c };
    this.syncFocus(sel, r, c);
    this.root.dispatchEvent(new CustomEvent('hx-grid:select', {
      bubbles: true,
      detail: { pane: paneArg === '3' ? 'right' : (isDtl ? 'detail' : 'master'), rowIdx: r, colIdx: c, rowId: tr.getAttribute('data-row-id'), field: td.getAttribute('data-field'), value: this.cellVal(td) }
    }));
  }

  private syncFocus(sel: string, r: number, c: number): void {
    this.qa('td.hx-cell-active', this.q(sel) || this.root).forEach(el => el.classList.remove('hx-cell-active'));
    const tr = this.getRows(sel)[r], td = tr ? this.qa('td[data-cell]', tr)[c] : null;
    if (!td) return;
    td.classList.add('hx-cell-active');
    const addr = this.q('[data-meta-address]'), fml = this.q('[data-meta-formula]');
    if (addr) addr.textContent = `${String.fromCharCode(65 + c)}${r + 1}`;
    if (fml) fml.value = this.cellVal(td);
  }

  private commitFormula(val: string): void {
    const paneArg: '1' | '2' | '3' = this.activePane === 'right' ? '3' : (this.activePane === 'detail' ? '2' : '1');
    const cur = paneArg !== '1' ? this.detailCursor : this.cursor;
    const tr = this.getRows(this.paneSel(paneArg))[cur.r], td = tr ? this.qa('td[data-cell]', tr)[cur.c] : null;
    if (!td || this.config.features?.editable === false) return;
    td.setAttribute('data-val', val);
    td.textContent = val;
    this.root.dispatchEvent(new CustomEvent('hx-metagrid:commit', { bubbles: true, detail: { rowId: tr.getAttribute('data-row-id'), field: td.getAttribute('data-field'), value: val } }));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (document.activeElement as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    const isExt = this.config.mode === 'metagrid-ext' || this.config.mode === 'extended';
    if (e.key === 'Escape') { e.preventDefault(); this.activePane = isExt ? 'master' : 'browser'; return; }
    if (e.key === 'Enter' && (this.activePane === 'browser' || (isExt && this.activePane === 'master'))) {
      e.preventDefault(); this.activePane = isExt ? 'detail' : 'master';
      const cur = isExt ? this.detailCursor : this.cursor;
      this.syncFocus(this.paneSel(isExt), cur.r, cur.c);
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();

    const isDtl = this.activePane === 'detail', sel = this.paneSel(isDtl), rows = this.getRows(sel);
    if (!rows.length) return;
    const cur = isDtl ? this.detailCursor : this.cursor;
    if (e.key === 'ArrowUp') cur.r = Math.max(0, cur.r - 1);
    if (e.key === 'ArrowDown') cur.r = Math.min(rows.length - 1, cur.r + 1);
    const cells = this.qa('td[data-cell]', rows[cur.r]);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      let nc = cur.c + dir;
      while (nc >= 0 && nc < cells.length && cells[nc].hasAttribute('data-cell-skip')) nc += dir;
      if (nc >= 0 && nc < cells.length) cur.c = nc;
    }
    this.syncFocus(sel, cur.r, cur.c);
  }

  destroy(): void { if (this.onKey) this.root.removeEventListener('keydown', this.onKey); }
}

export function initGrids(root: HTMLElement | Document): void {
  if (!root) return;
  const targetsMeta: HTMLElement[] = [];
  if ((root as HTMLElement).matches?.('meta-grid, [meta-grid]')) targetsMeta.push(root as HTMLElement);
  targetsMeta.push(...(Array.from(root.querySelectorAll?.('meta-grid, [meta-grid]') || []) as HTMLElement[]));
  targetsMeta.forEach((el: any) => {
    if (!el._metaGrid) el._metaGrid = new MetaGridController(el);
  });

  const targetsGrid: HTMLElement[] = [];
  if ((root as HTMLElement).matches?.('hx-grid, [hx-grid]')) targetsGrid.push(root as HTMLElement);
  targetsGrid.push(...(Array.from(root.querySelectorAll?.('hx-grid, [hx-grid]') || []) as HTMLElement[]));
  targetsGrid.forEach((el: any) => {
    if (el._hxGrid) return;
    const src = el.getAttribute('hx-grid-src');
    const grid = new EnterpriseDataGrid(el);
    el._hxGrid = grid;
    if (src) {
      fetch(src)
        .then(async (r) => parseMxDataRows(await r.text(), r.headers?.get?.('content-type') || ''))
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            grid.setColumns(Object.keys(data[0]).map(k => ({ field: k, header: k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' '), editable: true })));
            grid.setData(data);
          }
        }).catch(e => console.error('[htmx-grid]', src, e));
    }
  });
}

if (typeof window !== 'undefined') {
  (window as any).HxGrid = { EnterpriseDataGrid, MetaGridController, CellRegistry, parseFxConfig, init: initGrids };
  if (typeof (window as any).htmx?.registerExtension === 'function') {
    (window as any).htmx.registerExtension('grid', {
      htmx_after_process(elt: HTMLElement) { initGrids(elt); }
    });
  }
  const boot = () => { if (document.body) initGrids(document.body); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
}
