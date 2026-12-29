import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const MAX_PUBLIC_BYTES = 6 * 1024 * 1024;

function getDirectorySizeBytes(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirectorySizeBytes(fullPath);
    } else if (entry.isFile()) {
      total += fs.statSync(fullPath).size;
    }
  }
  return total;
}

describe('rollback-safe /sw.js contract (Review Focus #5)', () => {
  const swPath = path.resolve(process.cwd(), 'public/sw.js');
  const publicDir = path.resolve(process.cwd(), 'public');

  it('uses network-first for navigation requests and never precaches media assets', () => {
    const src = fs.readFileSync(swPath, 'utf8');
    expect(src).toContain("request.mode === 'navigate'");
    expect(src).toContain('fetch(event.request)');
    expect(src).toContain('celik-kodu-cache-v');
    expect(src).not.toMatch(/assets\/(guides|exercises|opengym)/);
    expect(src).not.toMatch(/\.(mp4|gif|webp)/i);
  });

  it('cleans legacy v1 caches on activate and takes control promptly', () => {
    const src = fs.readFileSync(swPath, 'utf8');
    expect(src).toContain('caches.keys()');
    expect(src).toContain('caches.delete(');
    expect(src).toContain('skipWaiting()');
    expect(src).toContain('clients.claim()');
    expect(src).not.toMatch(/cache\.addAll\(/);
  });

  it('keeps public/ strictly under 6 MB', () => {
    expect(fs.existsSync(swPath)).toBe(true);
    expect(getDirectorySizeBytes(publicDir)).toBeLessThan(MAX_PUBLIC_BYTES);
  });
});
