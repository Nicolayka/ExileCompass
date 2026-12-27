import { spawn } from 'node:child_process';
import type { Rect } from '../shared/types';

export async function readAtlasScreen(script: string, pid: number, bounds: Rect, cursor: { x: number; y: number }, roomTooltip: boolean | 'ground-item' = false): Promise<string[]> {
  const horizontal = roomTooltip === 'ground-item' ? 580 : roomTooltip ? 750 : 465;
  const above = roomTooltip === 'ground-item' ? 440 : roomTooltip ? 550 : 340;
  const x = roomTooltip === 'ground-item' ? bounds.x : Math.max(bounds.x, cursor.x - horizontal);
  const y = Math.max(bounds.y, cursor.y - above);
  const width = roomTooltip === 'ground-item' ? bounds.width : Math.min(bounds.x + bounds.width, cursor.x + horizontal) - x;
  const height = Math.min(bounds.y + bounds.height, cursor.y + 340) - y;
  if (width < 50 || height < 50) return [];
  return new Promise(resolve => {
    const mode = roomTooltip === 'ground-item' ? '-ReadGroundItem' : roomTooltip ? '-ReadRoomTooltip' : '-ReadAtlas';
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, mode], { windowsHide: true });
    let text = '';
    const finish = (lines: string[]) => { clearTimeout(timer); resolve(lines); };
    const timer = setTimeout(() => { child.kill(); finish([]); }, 8000);
    child.stderr.resume();
    child.stdin.on('error', () => finish([]));
    child.on('error', () => finish([]));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      text += chunk;
      if (text.length > 32_000) { child.kill(); finish([]); }
    });
    child.on('close', () => {
      try {
        const lines: unknown = JSON.parse(text.trim());
        finish(Array.isArray(lines) ? lines.filter((line): line is string => typeof line === 'string') : []);
      } catch { finish([]); }
    });
    child.stdin.end(JSON.stringify({ pid, x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }) + '\n');
  });
}
