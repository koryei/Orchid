/**
 * Hostile-input helpers shared by the Data Factory SDK client and its MCP
 * server: bounded JSON walks, prototype-pollution guards, credential
 * redaction and a single-flight token mutex.
 */
export {
  MAX_PATH_PARAM_LENGTH,
  assertSafePathValue,
  assertSafeQueryEntry,
  assertSafeRelativePath,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./transport";

/** Limits applied to untrusted JSON payloads. */
export interface JsonLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/** Conservative defaults for request bodies handled by this package. */
export const DEFAULT_JSON_LIMITS: JsonLimits = {
  maxDepth: 24,
  maxNodes: 20_000,
  maxStringLength: 200_000,
};

/** Keys that can mutate an object prototype when merged naively. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Walk a value iteratively (no recursion, so hostile nesting cannot blow the
 * stack) and report the first structural problem found.
 */
export function findUnsafeJson(value: unknown, limits: JsonLimits = DEFAULT_JSON_LIMITS): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > limits.maxNodes) {
      return "payload exceeds the maximum node count";
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > limits.maxStringLength) {
        return "payload contains an oversized string";
      }
      continue;
    }
    if (current === null || current === undefined || typeof current !== "object") {
      continue;
    }
    if (entry.depth >= limits.maxDepth) {
      return "payload exceeds the maximum nesting depth";
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(current)) {
      if (UNSAFE_KEYS.has(key)) {
        return `payload contains the unsafe key "${key}"`;
      }
      stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
    }
  }
  return null;
}

/** Throw when a JSON payload is hostile (polluted keys, deep nesting, oversized). */
export function assertSafeJson(value: unknown, label: string, limits: JsonLimits = DEFAULT_JSON_LIMITS): void {
  const problem = findUnsafeJson(value, limits);
  if (problem !== null) {
    throw new Error(`${label} rejected: ${problem}`);
  }
}

const REDACTION_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi,
  /((?:access|refresh|id)_token["'\s:=]+)[A-Za-z0-9\-._~+/]+=*/gi,
  /((?:authKey1|authKey2|serviceToken|client_secret|password|authorization)["'\s:=]+)[^"'\s,}]+/gi,
  /(\bsig=)[^&\s]+/gi,
];

/** Remove bearer tokens and credential-shaped values from free-form text. */
export function redactSecrets(input: string): string {
  let output = input;
  for (const pattern of REDACTION_PATTERNS) {
    output = output.replace(pattern, (_match, prefix: string) => `${prefix}[REDACTED]`);
  }
  return output;
}

/** Returns a bearer token, possibly after an asynchronous refresh. */
export type AccessTokenProvider = () => string | Promise<string>;

/**
 * Single-flight token cache: concurrent callers share one in-flight refresh so
 * a burst of requests cannot stampede the identity endpoint.
 */
export class TokenMutex {
  private readonly provider: AccessTokenProvider;
  private cached: string | undefined;
  private pending: Promise<string> | undefined;
  private refreshes = 0;

  constructor(provider: AccessTokenProvider) {
    this.provider = provider;
  }

  /** Number of provider invocations performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Resolve the token, collapsing concurrent refreshes into one call. */
  async get(): Promise<string> {
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (this.pending === undefined) {
      this.pending = (async () => {
        try {
          this.refreshes += 1;
          const token = await this.provider();
          this.cached = token;
          return token;
        } finally {
          this.pending = undefined;
        }
      })();
    }
    return this.pending;
  }

  /** Drop the cached token so the next caller refreshes it. */
  invalidate(): void {
    this.cached = undefined;
  }
}
