/**
 * Hyperstack Canvas Engine: Zero-bloat plugin for draggable spatial nodes, flow-slot
 * dropzones, selection leases, snapping, and elastic SVG connections
 * 
 * Supports:
 * - Draggable spatial nodes ([hx-drag], [hx-drag="pin"], [hx-drag="flow"], [hx-drag-handle])
 * - Flow-slot dropzones ([hx-slot], [hx-accepts], [hx-max-items]) with reorder events
 * - Selection & focus lease dispatch ([hx-selectable] -> hx-stream:select)
 * - Grid snapping ([hx-snap="10"])
 * - Hierarchical layer nesting & elastic dynamic cubic Bézier connectors (path[hx-connect])
 * - `.mx` escaped-pipe (`\|`) table codec (`HxCanvas.mx`)
 */

import * as MxTable from './mx-table';

export interface CanvasNodeState {
  id: string;
  left: number;
  top: number;
  layer: number;
}

export interface SlotDropDetail {
  objid: string;
  blockType: string | null;
  fromSlot: string | null;
  toSlot: string;
  index: number;
  layerz: number;
}

export interface SelectNodeDetail {
  objid: string;
  slot: string | null;
  layerz: number;
  blockType: string | null;
  element: HTMLElement;
}

export function getCanvasLayer(el: HTMLElement | null): number {
  if (!el) return -1;
  const explicitLayer = el.getAttribute('hx-layer') || el.getAttribute('app-layer') || el.getAttribute('layerz');
  if (explicitLayer !== null && !isNaN(Number(explicitLayer))) {
    return Number(explicitLayer);
  }
  if (!el.closest('[hx-canvas], [hx-slot]')) return -1;
  let layer = 0;
  let curr = el.parentElement;
  while (curr && curr.hasAttribute) {
    if (curr.hasAttribute('hx-canvas')) return layer;
    if (curr.hasAttribute('hx-drag') || curr.hasAttribute('hx-slot')) layer++;
    curr = curr.parentElement;
  }
  return layer;
}

/**
 * Checks whether a flow slot (`[hx-slot]`) can accept a given block type,
 * honoring `[hx-accepts]` (comma-separated) and `[hx-max-items]`.
 */
export function canSlotAccept(
  slotEl: HTMLElement,
  blockType: string | null,
  movingNode?: HTMLElement | null
): boolean {
  const accepts = slotEl.getAttribute('hx-accepts');
  if (accepts && accepts.trim() !== '' && accepts.trim() !== '*') {
    const allowed = accepts.split(',').map((s) => s.trim()).filter(Boolean);
    if (!blockType || !allowed.includes(blockType)) {
      return false;
    }
  }

  const maxAttr = slotEl.getAttribute('hx-max-items');
  if (maxAttr !== null && maxAttr.trim() !== '') {
    const maxItems = parseInt(maxAttr, 10);
    if (!isNaN(maxItems) && maxItems >= 0) {
      const currentChildren = Array.from(slotEl.children).filter(
        (c) => (c as HTMLElement).hasAttribute?.('hx-drag') && c !== movingNode
      );
      if (currentChildren.length >= maxItems) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Computes the insertion index within an `[hx-slot]` container from pointer Y.
 */
export function computeSlotInsertIndex(
  slotEl: HTMLElement,
  clientY: number,
  draggedEl?: HTMLElement | null
): number {
  const children = Array.from(slotEl.children).filter(
    (c) => (c as HTMLElement).hasAttribute?.('hx-drag') && c !== draggedEl
  ) as HTMLElement[];

  for (let i = 0; i < children.length; i++) {
    const rect = children[i].getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    if (clientY < midY) {
      return i;
    }
  }
  return children.length;
}

/**
 * Moves a flow node into `targetSlot` at `index` and emits `hx-slot-drop`.
 */
export function moveNodeToSlot(
  node: HTMLElement,
  targetSlot: HTMLElement,
  index: number
): SlotDropDetail {
  const fromSlotEl = node.parentElement?.closest?.('[hx-slot]') as HTMLElement | null;
  const fromSlot = fromSlotEl ? fromSlotEl.getAttribute('hx-slot') : node.getAttribute('slot');
  const toSlot = targetSlot.getAttribute('hx-slot') || targetSlot.id || 'default';
  const blockType = node.getAttribute('hx-block-type') || node.getAttribute('data-block-type');
  const objid = node.getAttribute('objid') || node.id || '';

  const siblings = Array.from(targetSlot.children).filter(
    (c) => (c as HTMLElement).hasAttribute?.('hx-drag') && c !== node
  );

  const clampedIndex = Math.max(0, Math.min(index, siblings.length));
  if (clampedIndex >= siblings.length) {
    targetSlot.appendChild(node);
  } else {
    targetSlot.insertBefore(node, siblings[clampedIndex]);
  }

  node.setAttribute('slot', toSlot);
  const layerz = Math.max(0, getCanvasLayer(node));

  const detail: SlotDropDetail = {
    objid,
    blockType,
    fromSlot,
    toSlot,
    index: clampedIndex,
    layerz,
  };

  if (typeof CustomEvent !== 'undefined') {
    node.dispatchEvent(new CustomEvent('hx-slot-drop', { bubbles: true, detail }));
  }
  if (typeof window !== 'undefined' && (window as any).htmx) {
    (window as any).htmx.trigger(node, 'hx-slot-drop', detail);
  }

  return detail;
}

/**
 * Marks a `[hx-selectable]` node as active, acquires a focus lease if HxBolt is
 * present, and dispatches `hx-stream:select` for external property inspectors.
 */
export function selectCanvasNode(node: HTMLElement, authorId: string = 'local'): SelectNodeDetail {
  const scope: any = node.closest('[hx-canvas], [hx-slot]')?.parentElement || (typeof document !== 'undefined' ? document : null);
  scope?.querySelectorAll?.('[hx-selectable][data-hx-selected="true"]').forEach((el: Element) => {
    if (el !== node) {
      el.removeAttribute('data-hx-selected');
      el.setAttribute('aria-selected', 'false');
    }
  });

  node.setAttribute('data-hx-selected', 'true');
  node.setAttribute('aria-selected', 'true');

  const objid = node.getAttribute('objid') || node.id || '';
  const slotEl = node.closest('[hx-slot]') as HTMLElement | null;
  const slot = slotEl ? slotEl.getAttribute('hx-slot') : node.getAttribute('slot');
  const layerz = Math.max(0, getCanvasLayer(node));
  const blockType = node.getAttribute('hx-block-type') || node.getAttribute('data-block-type');

  if (typeof window !== 'undefined' && objid && (window as any).HxBolt?.acquireLease) {
    (window as any).HxBolt.acquireLease(objid, authorId, 'focus');
  }

  const detail: SelectNodeDetail = {
    objid,
    slot,
    layerz,
    blockType,
    element: node,
  };

  if (typeof document !== 'undefined' && typeof CustomEvent !== 'undefined') {
    document.dispatchEvent(new CustomEvent('hx-stream:select', { bubbles: true, detail }));
  }

  return detail;
}

export function updateCanvasConnections(canvas: HTMLElement | null): void {
  if (!canvas) return;
  const connections = canvas.querySelectorAll('path[hx-connect]');

  connections.forEach(path => {
    const fromId = path.getAttribute('hx-connect-from');
    const toId = path.getAttribute('hx-connect-to');

    if (!fromId || !toId) return;

    const fromNode = document.getElementById(fromId);
    const toNode = document.getElementById(toId);

    if (fromNode && toNode) {
      const fromRect = fromNode.getBoundingClientRect();
      const toRect = toNode.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();

      const x1 = fromRect.right - canvasRect.left;
      const y1 = fromRect.top + fromRect.height / 2 - canvasRect.top;

      const x2 = toRect.left - canvasRect.left;
      const y2 = toRect.top + toRect.height / 2 - canvasRect.top;

      const offset = Math.max(Math.abs(x2 - x1) / 2, 50);
      const d = `M ${x1} ${y1} C ${x1 + offset} ${y1}, ${x2 - offset} ${y2}, ${x2} ${y2}`;
      path.setAttribute('d', d);
    }
  });
}

export function initCanvasEngine(): void {
  if (typeof document === 'undefined') return;

  // 1. Draggable Nodes & Auto Snap
  document.addEventListener('mousedown', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (!target) return;

    // Ignore interactive elements unless explicitly dragging a handle
    if (target.closest('input, textarea, button, select, [contenteditable="true"]')) {
      if (!target.closest('[hx-drag-handle]')) return;
    }

    const dragHandle = target.closest('[hx-drag-handle]') || target.closest('[hx-drag]');
    if (!dragHandle) return;

    const node = (dragHandle.closest('[hx-drag]') || dragHandle) as HTMLElement;
    if (!node) return;

    // Selection on pointer down if [hx-selectable]
    if (node.hasAttribute('hx-selectable')) {
      selectCanvasNode(node);
    }

    const isFlowMode = node.getAttribute('hx-drag') === 'flow' || (!!node.closest('[hx-slot]') && !node.closest('[hx-canvas]'));
    const canvas = node.closest('[hx-canvas]') as HTMLElement | null;
    const snap = canvas ? parseInt(canvas.getAttribute('hx-snap') || '1', 10) || 1 : 1;

    const startX = e.clientX;
    const startY = e.clientY;

    if (isFlowMode) {
      node.style.opacity = '0.65';
      const onFlowUp = (upEvent: MouseEvent): void => {
        node.style.opacity = '';
        document.removeEventListener('mouseup', onFlowUp);

        node.style.visibility = 'hidden';
        const targetUnderMouse = document.elementFromPoint(upEvent.clientX, upEvent.clientY) as HTMLElement | null;
        node.style.visibility = 'visible';

        const targetSlot = targetUnderMouse?.closest<HTMLElement>('[hx-slot]');
        if (targetSlot && !node.contains(targetSlot)) {
          const blockType = node.getAttribute('hx-block-type') || node.getAttribute('data-block-type');
          if (canSlotAccept(targetSlot, blockType, node)) {
            const insertIdx = computeSlotInsertIndex(targetSlot, upEvent.clientY, node);
            moveNodeToSlot(node, targetSlot, insertIdx);
          }
        }
      };
      document.addEventListener('mouseup', onFlowUp);
      return;
    }

    let initialLeft = parseFloat(node.style.left);
    let initialTop = parseFloat(node.style.top);

    if (isNaN(initialLeft)) initialLeft = node.offsetLeft;
    if (isNaN(initialTop)) initialTop = node.offsetTop;

    node.style.zIndex = '100';

    function onMouseMove(moveEvent: MouseEvent): void {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      let newLeft = initialLeft + dx;
      let newTop = initialTop + dy;

      if (snap > 1) {
        newLeft = Math.round(newLeft / snap) * snap;
        newTop = Math.round(newTop / snap) * snap;
      }

      node.style.left = `${newLeft}px`;
      node.style.top = `${newTop}px`;

      // Update visual coordinates if present
      node.querySelectorAll<HTMLElement>('.coord-x').forEach(el => { el.innerText = String(newLeft); });
      node.querySelectorAll<HTMLElement>('.coord-y').forEach(el => { el.innerText = String(newTop); });

      updateCanvasConnections(canvas);
    }

    function onMouseUp(upEvent: MouseEvent): void {
      node.style.zIndex = '';
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);

      // Layering & Overlap Drop Logic
      node.style.visibility = 'hidden';
      const targetUnderMouse = document.elementFromPoint(upEvent.clientX, upEvent.clientY) as HTMLElement | null;
      node.style.visibility = 'visible';

      const dropZone = targetUnderMouse ? targetUnderMouse.closest<HTMLElement>('[hx-drag], [hx-canvas]') : null;

      if (dropZone && dropZone !== node && !node.contains(dropZone)) {
        const targetLayer = getCanvasLayer(dropZone);

        if (dropZone.hasAttribute('hx-canvas')) {
          // Drop on Layer 0 (Canvas)
          reparentNode(node, dropZone, snap);
        } else if (dropZone.hasAttribute('hx-drag') && targetLayer === 0) {
          // Drop on Layer 1 (Node sitting directly on Canvas) -> Node becomes Layer 2
          reparentNode(node, dropZone, snap);
        }
      }

      updateCanvasConnections(canvas);

      if ((window as any).htmx) {
        (window as any).htmx.trigger(node, 'canvas-drop', { left: node.style.left, top: node.style.top, id: node.id });
      }
    }

    function reparentNode(child: HTMLElement, newParent: HTMLElement, snapValue: number): void {
      const rect = child.getBoundingClientRect();
      newParent.appendChild(child);
      const parentRect = newParent.getBoundingClientRect();

      let newLeft = rect.left - parentRect.left;
      let newTop = rect.top - parentRect.top;

      if (snapValue > 1) {
        newLeft = Math.round(newLeft / snapValue) * snapValue;
        newTop = Math.round(newTop / snapValue) * snapValue;
      }

      child.style.left = `${newLeft}px`;
      child.style.top = `${newTop}px`;

      child.querySelectorAll<HTMLElement>('.coord-x').forEach(el => { el.innerText = String(newLeft); });
      child.querySelectorAll<HTMLElement>('.coord-y').forEach(el => { el.innerText = String(newTop); });
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  });

  // 2. Click-to-select for [hx-selectable] outside drag handles
  document.addEventListener('click', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (!target || target.closest('input, textarea, button, select, [contenteditable="true"]')) return;
    const selectable = target.closest<HTMLElement>('[hx-selectable]');
    if (selectable) {
      selectCanvasNode(selectable);
    }
  });

  function setupCanvasDOM(): void {
    document.querySelectorAll<HTMLElement>('[hx-canvas]').forEach(c => updateCanvasConnections(c));

    document.querySelectorAll<HTMLElement>('[hx-drag]').forEach(node => {
      if (node.getAttribute('hx-drag') === 'flow') return;
      if (node.closest('[hx-slot]') && !node.closest('[hx-canvas]')) return;
      if (!node.style.left) node.style.left = `${node.offsetLeft}px`;
      if (!node.style.top) node.style.top = `${node.offsetTop}px`;
      node.style.position = 'absolute';
    });

    const observer = new MutationObserver(() => {
      document.querySelectorAll<HTMLElement>('[hx-canvas]').forEach(c => updateCanvasConnections(c));
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupCanvasDOM);
  } else {
    setupCanvasDOM();
  }
}

// Auto initialize in browser
if (typeof window !== 'undefined') {
  initCanvasEngine();
  (window as any).HxCanvas = {
    updateConnections: updateCanvasConnections,
    getLayer: getCanvasLayer,
    canSlotAccept,
    computeSlotInsertIndex,
    moveNodeToSlot,
    selectNode: selectCanvasNode,
    mx: MxTable,
    init: initCanvasEngine
  };
}
