import { spawn } from 'node:child_process';
import { skillNameRegion } from '../core/features/skill-name';
import { decodeMapPreview } from './map-preview-pixels';

export async function readSkillName(script: string, image: string, language: 'ru' | 'en'): Promise<string | null> {
  const region = skillNameRegion(decodeMapPreview(image));
  if (!region) return null;
  return new Promise(resolve => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-ReadSkillName', '-SkillLanguage', language], { windowsHide: true });
    let output = '';
    const timeout = setTimeout(() => { child.kill(); resolve(null); }, 15000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => { output += chunk; if (output.length > 20000) child.kill(); });
    child.on('error', () => { clearTimeout(timeout); resolve(null); });
    child.stdin.on('error', () => { child.kill(); });
    child.on('close', code => {
      clearTimeout(timeout);
      try {
        const names: unknown = JSON.parse(output.trim());
        if (code === 0 && Array.isArray(names)) {
          const candidates = names.filter((name): name is string => typeof name === 'string' && /^[\p{L}][\p{L} \-’']{1,79}$/u.test(name));
          resolve(candidates.length === 1 ? candidates[0]! : null);
          return;
        }
      } catch { /* Missing OCR languages and unreadable titles leave the current name intact. */ }
      resolve(null);
    });
    child.stdin.end(JSON.stringify({ ...region, image: image.split(',')[1] }) + '\n');
  });
}
