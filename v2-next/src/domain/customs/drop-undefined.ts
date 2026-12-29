const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 20;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  if (value instanceof Date || Object.prototype.toString.call(value) === '[object Date]') {
    return false;
  }
  const proto = Object.getPrototypeOf(value) as object | null;
  if (proto === Object.prototype || proto === null) {
    return true;
  }
  const protoProto = Object.getPrototypeOf(proto) as object | null;
  const ctor = (proto as { constructor?: { name?: unknown } }).constructor;
  return protoProto === null && ctor?.name === 'Object';
}

function stripUndefinedInternal(
  value: unknown,
  depth: number,
  ancestors: WeakSet<object>
): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    if (depth > MAX_DEPTH || ancestors.has(value)) {
      return [];
    }
    ancestors.add(value);
    try {
      const out: unknown[] = [];
      for (let i = 0; i < value.length; i++) {
        const item = value[i];
        if (item === undefined) {
          continue;
        }
        const cleaned = stripUndefinedInternal(item, depth + 1, ancestors);
        if (cleaned !== undefined) {
          out.push(cleaned);
        }
      }
      return out;
    } finally {
      ancestors.delete(value);
    }
  }
  if (!isPlainObject(value)) {
    // Keep Date and all non-plain class instances opaque.
    return value;
  }
  if (depth > MAX_DEPTH) {
    return {};
  }
  if (ancestors.has(value)) {
    return undefined;
  }

  ancestors.add(value);
  try {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (PROTO_KEYS.has(key)) {
        continue;
      }
      const nextVal = value[key];
      if (nextVal === undefined) {
        continue;
      }
      const cleaned = stripUndefinedInternal(nextVal, depth + 1, ancestors);
      if (cleaned !== undefined) {
        out[key] = cleaned;
      }
    }
    return out;
  } finally {
    ancestors.delete(value);
  }
}

/**
 * Pure recursive copy that strips `value === undefined` keys from plain objects,
 * `undefined` elements and sparse holes from arrays, and prototype-pollution keys,
 * preserving `null`, `0`, `false`, `""`, `Date`, and non-plain class instances without
 * mutating the input.
 */
export function dropUndefinedKeys<T>(value: T): T {
  return stripUndefinedInternal(value, 0, new WeakSet()) as T;
}
