import { app, BrowserWindow, screen } from 'electron';
import path from 'node:path';
import fs from 'node:fs';

type EditorView = 'settings' | 'builds';
type Bounds = { x: number; y: number; width: number; height: number };
const windows = new Map<EditorView, BrowserWindow>();
const layouts = {
  settings: { width: 980, height: 740, minWidth: 720, minHeight: 520, title: 'Exile Compass' },
  builds: { width: 1440, height: 960, minWidth: 960, minHeight: 640, title: 'Exile Compass — Builds' },
};
let stateDirectory: (() => string) | undefined;
export function configureSettingsWindowState(directory: () => string): void { stateDirectory = directory; }
function workAreaFor(bounds?: Bounds) {
  const display = bounds ? screen.getAllDisplays().find(display => bounds.x < display.workArea.x + display.workArea.width
    && bounds.x + bounds.width > display.workArea.x && bounds.y < display.workArea.y + display.workArea.height
    && bounds.y + bounds.height > display.workArea.y) : undefined;
  return (display ?? screen.getPrimaryDisplay()).workArea;
}
function savedBounds(view: EditorView): Bounds | undefined {
  if (!stateDirectory) return;
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(stateDirectory(), `${view}-window.json`), 'utf8')) as Bounds;
    if (![saved.x, saved.y, saved.width, saved.height].every(Number.isFinite) || saved.width < 100 || saved.height < 100) return;
    const area = workAreaFor(saved), layout = layouts[view];
    const width = Math.min(Math.max(layout.minWidth, saved.width), area.width);
    const height = Math.min(Math.max(layout.minHeight, saved.height), area.height);
    return { x: Math.max(area.x, Math.min(saved.x, area.x + area.width - width)),
      y: Math.max(area.y, Math.min(saved.y, area.y + area.height - height)), width, height };
  } catch { return; }
}

/** Shared native editor lifecycle and geometry, with one independent instance per view. */
function openEditorWindow(view: EditorView, bounds?: Bounds): BrowserWindow {
  const present = (window: BrowserWindow, focus: boolean) => {
    window.show();
    if (view === 'builds') hideSettingsWindow();
    if (focus) window.focus();
  };
  const existing = windows.get(view);
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) existing.restore();
    present(existing, true);
    return existing;
  }
  const layout = layouts[view];
  bounds ??= savedBounds(view);
  const area = workAreaFor(bounds);
  const window = new BrowserWindow({
    icon: path.join(app.getAppPath(), 'assets', process.platform === 'win32' ? 'exilecompass.ico' : 'exilecompass-icon-256.png'),
    x: bounds?.x, y: bounds?.y,
    width: bounds?.width ?? Math.min(layout.width, area.width),
    height: bounds?.height ?? Math.min(layout.height, area.height),
    minWidth: Math.min(layout.minWidth, area.width), minHeight: Math.min(layout.minHeight, area.height),
    show: false, title: layout.title, autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(app.getAppPath(), 'dist/main/preload.cjs'), contextIsolation: true,
      nodeIntegration: false, sandbox: false,
      additionalArguments: view === 'builds' ? ['--exilecompass-builds'] : [],
    },
  });
  windows.set(view, window);
  let pending: Bounds | undefined, timer: ReturnType<typeof setTimeout> | undefined, quitting = false;
  const flush = () => {
    clearTimeout(timer); timer = undefined;
    if (!pending || !stateDirectory) return;
    try {
      const file = path.join(stateDirectory(), `${view}-window.json`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(pending)); fs.renameSync(file + '.tmp', file);
      pending = undefined;
    } catch { /* Retain the last saved geometry when writing fails. */ }
  };
  const remember = () => {
    if (!stateDirectory || window.isDestroyed() || window.isMinimized() || window.isMaximized?.()) return;
    const next = window.getBounds();
    if (![next.x, next.y, next.width, next.height].every(Number.isFinite) || next.width < 100 || next.height < 100) return;
    pending = next; clearTimeout(timer); timer = setTimeout(flush, 250); timer.unref?.();
  };
  const beforeQuit = () => { quitting = true; flush(); };
  app.once?.('before-quit', beforeQuit);
  window.on('move', remember); window.on('resize', remember);
  window.on('close', event => {
    remember(); flush();
    if (view === 'builds' && !quitting) { event?.preventDefault(); window.hide(); }
  });
  window.on('closed', () => {
    flush(); app.removeListener?.('before-quit', beforeQuit);
    if (windows.get(view) === window) windows.delete(view);
  });
  window.once('ready-to-show', () => { if (!window.isDestroyed()) present(window, view === 'builds'); });
  void window.loadFile(path.join(app.getAppPath(), 'dist/renderer', 'index.html'), { query: { view } });
  return window;
}

export function openSettingsWindow(bounds?: Bounds): BrowserWindow { return openEditorWindow('settings', bounds); }
export function openBuildsWindow(): BrowserWindow { return openEditorWindow('builds'); }
export function settingsWindowBounds(): Bounds | null {
  const window = windows.get('settings');
  return window && !window.isDestroyed() ? window.getBounds() : null;
}
export function settingsWindowVisible(): boolean {
  const window = windows.get('settings');
  return Boolean(window && !window.isDestroyed() && window.isVisible());
}
export function hideSettingsForStashFrame(): () => void { return hideEditorForCapture('settings'); }
export function hideBuildsForCapture(): () => void { return hideEditorForCapture('builds'); }
function hideEditorForCapture(view: EditorView): () => void {
  const window = windows.get(view);
  const wasVisible = Boolean(window && !window.isDestroyed() && window.isVisible());
  if (wasVisible) window!.hide();
  return () => { if (wasVisible && window && windows.get(view) === window && !window.isDestroyed()) window.show(); };
}
export function isSettingsSender(sender: unknown): boolean {
  const window = windows.get('settings');
  return Boolean(window && !window.isDestroyed() && window.webContents === sender);
}
export function isBuildsSender(sender: unknown): boolean {
  const window = windows.get('builds');
  return Boolean(window && !window.isDestroyed() && window.webContents === sender);
}
export function hideSettingsWindow(): void {
  const window = windows.get('settings');
  if (window && !window.isDestroyed()) window.hide();
}
