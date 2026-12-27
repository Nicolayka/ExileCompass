import { inflateSync } from 'node:zlib';
const limit = 1024 * 1024;
/** Canonical endpoints only; redirects must not turn this into an arbitrary URL fetcher. */
export function buildSourceUrl(input: string): string {
  let url: URL;
  try { url = new URL(input); } catch { throw Error('build.importLink'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search) throw Error('build.importLink');
  let match: RegExpMatchArray | null;
  if (url.hostname === 'poe.ninja' && (match = url.pathname.match(/^\/poe2\/pob\/(?:raw\/)?([\w-]{1,100})\/?$/u))) return 'https://poe.ninja/poe2/pob/raw/' + match[1];
  if (url.hostname === 'poe2db.tw' && (match = url.pathname.match(/^\/pob\/([\w-]{1,100})(?:\/raw)?\/?$/u))) return 'https://poe2db.tw/pob/' + match[1] + '/raw';
  throw Error('build.importLink');
}
export function decodeBuildCode(input: string): string {
  const text = input.trim();
  if (text.length > limit) throw Error('build.importTooLarge');
  if (text.startsWith('<')) return text;
  if (!/^[A-Za-z0-9_+\/=-]+$/u.test(text)) throw Error('build.importInvalid');
  try { return inflateSync(Buffer.from(text, 'base64url'), { maxOutputLength: limit }).toString('utf8'); }
  catch { throw Error('build.importInvalid'); }
}
export async function loadBuildSource(input: unknown, request: typeof fetch = fetch): Promise<string> {
  if (typeof input !== 'string' || !input.trim() || input.length > limit) throw Error('build.importInvalid');
  if (!/^https?:/iu.test(input.trim())) return decodeBuildCode(input);
  const url = buildSourceUrl(input.trim());
  const response = await request(url, { signal: AbortSignal.timeout(15000), redirect: 'error', credentials: 'omit' });
  if (!response.ok) throw Error('build.importNetwork');
  if (Number(response.headers.get('content-length')) > limit) throw Error('build.importTooLarge');
  const reader = response.body?.getReader();
  if (!reader) throw Error('build.importNetwork');
  const chunks: Uint8Array[] = []; let size = 0;
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > limit) throw Error('build.importTooLarge'); chunks.push(value); } }
  finally { await reader.cancel(); }
  return decodeBuildCode(Buffer.concat(chunks).toString('utf8'));
}
