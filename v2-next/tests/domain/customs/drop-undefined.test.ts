import { describe, it, expect } from 'vitest';
import { createBridgeCustoms } from '@/domain/customs/bridge-customs';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';

describe('dropUndefinedKeys', () => {
  it('recursively removes undefined keys from nested plain objects without mutating input', () => {
    const input = {
      id: 'log_1',
      note: undefined,
      meta: {
        source: 'manual',
        garminId: undefined,
        nested: {
          keep: 'ok',
          drop: undefined,
        },
      },
    };
    const out = dropUndefinedKeys(input);

    expect(out).toEqual({
      id: 'log_1',
      meta: {
        source: 'manual',
        nested: {
          keep: 'ok',
        },
      },
    });
    expect(Object.prototype.hasOwnProperty.call(out, 'note')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(out.meta, 'garminId')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(out.meta.nested, 'drop')).toBe(false);
    // Input must remain untouched
    expect(Object.prototype.hasOwnProperty.call(input, 'note')).toBe(true);
    expect(out).not.toBe(input);
    expect(out.meta).not.toBe(input.meta);
  });

  it('preserves null, 0, false, and empty string values', () => {
    const input = {
      a: null,
      b: 0,
      c: false,
      d: '',
      e: undefined,
      arr: [null, 0, false, ''],
    };
    const out = dropUndefinedKeys(input);

    expect(out).toEqual({
      a: null,
      b: 0,
      c: false,
      d: '',
      arr: [null, 0, false, ''],
    });
    expect(Object.prototype.hasOwnProperty.call(out, 'e')).toBe(false);
  });

  it('strips undefined keys from objects inside arrays without mutating originals', () => {
    const item = { weight: 30, reps: 10, note: undefined, nested: { rpe: 8, skip: undefined } };
    const input = { sets: [item, null, { weight: 0, extra: undefined }] };
    const out = dropUndefinedKeys(input);

    expect(out).toEqual({
      sets: [{ weight: 30, reps: 10, nested: { rpe: 8 } }, null, { weight: 0 }],
    });
    expect(Object.prototype.hasOwnProperty.call(out.sets[0] as object, 'note')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(item, 'note')).toBe(true);
  });

  it('handles circular references and max depth safely without throwing', () => {
    const cyclic: Record<string, unknown> = { ok: 1, drop: undefined };
    cyclic.self = cyclic;
    const cyclicArr: unknown[] = [{ keep: true, drop: undefined }];
    cyclicArr.push(cyclicArr);
    cyclic.arr = cyclicArr;

    const out = dropUndefinedKeys(cyclic);
    expect(out.ok).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(out, 'drop')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(out, 'self')).toBe(false);
    expect(out.arr).toEqual([{ keep: true }, []]);

    // Deep nesting past max depth 20 does not overflow stack
    let deep: Record<string, unknown> = { leaf: 'ok', drop: undefined };
    for (let i = 0; i < 25; i++) {
      deep = { child: deep, drop: undefined };
    }
    expect(() => dropUndefinedKeys(deep)).not.toThrow();
  });

  it('keeps Date and non-plain class instances opaque', () => {
    class CustomSentinel {
      readonly value: string;
      readonly maybe: undefined = undefined;
      constructor(value: string) {
        this.value = value;
      }
    }

    const createdAt = new Date('2026-11-11T12:00:00.000Z');
    const sentinel = new CustomSentinel('serverTimestamp');
    const map = new Map([['k', 1]]);

    const input = {
      createdAt,
      sentinel,
      map,
      removed: undefined,
    };

    const out = dropUndefinedKeys(input);
    expect(out.createdAt).toBe(createdAt);
    expect(out.sentinel).toBe(sentinel);
    expect(out.map).toBe(map);
    expect(Object.prototype.hasOwnProperty.call(out, 'removed')).toBe(false);
  });

  it('strips literal undefined elements and sparse holes from arrays (T24 cloud write safety)', () => {
    expect(dropUndefinedKeys([1, undefined, 2])).toEqual([1, 2]);

    const sparse: Array<number | undefined> = [1];
    sparse[3] = 4;
    const cleanedSparse = dropUndefinedKeys(sparse);
    expect(cleanedSparse).toEqual([1, 4]);
    expect(cleanedSparse.length).toBe(2);

    const customs = createBridgeCustoms({ now: () => 1794398400000 });
    const session = customs.sanitizeActiveSession({
      exercises: [{ id: 'a', note: undefined }, undefined],
    });
    expect(session).toEqual({ exercises: [{ id: 'a' }] });
    expect((session?.exercises as unknown[]).includes(undefined)).toBe(false);

    expect(customs.sanitizeActiveSession({ exercises: [undefined] })).toBeNull();
    expect(customs.getStats().rejectedCount).toBe(1);
  });

  it('strips prototype pollution keys and preserves primitives at top level', () => {
    const parsed = JSON.parse('{"safe":1,"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const out = dropUndefinedKeys(parsed);
    expect(out).toEqual({ safe: 1 });
    expect(Object.prototype.hasOwnProperty.call(out, '__proto__')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    expect(dropUndefinedKeys(null)).toBeNull();
    expect(dropUndefinedKeys(undefined)).toBeUndefined();
    expect(dropUndefinedKeys(42)).toBe(42);
    expect(dropUndefinedKeys('text')).toBe('text');
  });
});
