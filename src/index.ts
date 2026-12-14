/**
 * Hyperstack — Hyper Reactive Lean Framework Suite Entrypoint
 * 
 * Provides typed exports of all Hyperstack engines for fullstack frameworks,
 * bundlers, SSR runtimes, and TypeScript applications.
 */

export type * from './types.d';
export { HxBolt, HyperFX, SignalTracker, SparseMatrix, streamBatch, parseMicroDelta, createReactiveObject, evaluateExpression, executeAction, safeEvaluate, safeExecuteAction, formatDiag, reportError, ERROR_CATALOG, config, runWithEffect, getDiagnostics, clearDiagnostics, diagnosticHistory, authState, matchRole, matchPermission, enforceElementAuth, bindAuthDirectives, discoverMetaAuth, getOrCreateChannel, defineStructSchema, validateStruct } from './htmx-bolt';
export type { Channel } from './htmx-bolt';
export { HxFlash, FlashDatabase, ColumnStore } from './htmx-flash';
export { HxForm, defaultValidators, defaultMessages, validateInput, initForm, cellTransaction, cellTransactions } from './htmx-form';
export { HxVibe, FlipManager, initVibe, initVssShader, initVssAttribute, setVssTheme, openVssSheet, closeVssSheet } from './htmx-vibe';
export { parseVss, compileVssToCss } from './vss-compiler';
export type { VssMeta, VssTokenRow, VssSurfaceRow, VssFxRule, ParsedVss, CompileVssOptions } from './vss-compiler';
export { HxA11y, trapFocus, initRovingTabindex, initMatrixNav, announce, initA11y } from './htmx-a11y';
export { VirtualScroller, VirtualScroller2D, initVirtual } from './htmx-virtual';
export { EnterpriseDataGrid, initGrids } from './htmx-grid';
export { HxOffline } from './htmx-offline';
export { HxDevTools, $diag, DiagnosticService } from './htmx-devtools';
export type { LiveDiagEvent, DiagCategory, DiagSeverity } from './htmx-devtools';
export { HxCalc, CalcEngine, cellToCoords, coordsToCell, expandRange } from './htmx-calc';
export { HxSim, SimCanvasRunner, Vec2, Boid, GravitySimulation, CollisionSimulation, LifeSimulation, SlimeSimulation } from './htmx-sim';
export { Appz, AppzChan, AppzNavigator, HardwareBridge, applySegmentLayerStyles, getAppzChannel } from './appz';
export { initCanvasEngine, updateCanvasConnections, getCanvasLayer, canSlotAccept, computeSlotInsertIndex, moveNodeToSlot, selectCanvasNode } from './htmx-canvas';
export type { CanvasNodeState, SlotDropDetail, SelectNodeDetail } from './htmx-canvas';
export { splitMxTableRow, escapeMxCell, formatMxTableRow, isMxSeparatorRow, parseMxTable, serializeMxTable, parsePinDirective, formatPinDirective, parseMxScalar, parseMxDataRows, parseFxPolicy } from './mx-table';
export type { MxPinCoords, MxTableData } from './mx-table';
export { HyHook, HyperHookEngine, HyperPlane, HyperFlag, HyperFrameCodec } from './hy-hook';
export type { HyperFrame, HySwapStrategy, HyHookEvent, HySubscription, HyHookDiagnostics } from './hy-hook';
export { HxUsers, UsersEngine, parseUsersFx, classifyClientBrowser, redactEventProps } from './hx-users';
export type { UsersFxConfig, UserRuntimeContext, TrackedUserEvent } from './hx-users';
