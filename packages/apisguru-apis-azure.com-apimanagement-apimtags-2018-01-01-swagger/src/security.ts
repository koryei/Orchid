/**
 * Small, dependency-free security helpers shared by the SDK client and the MCP
 * server: secret redaction and a single-flight token gate that makes concurrent
 * OAuth refreshes collapse into exactly one upstream refresh.
 */

/** Marker substituted for any secret that would otherwise leak into output. */
export const REDACTED = "[REDACTED]";

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Replace every occurrence of a secret inside a string. */
export function redactText(text: string, secret: string | undefined): string {
  if (!secret || secret.length < 4) {
    return text;
  }
  return text.split(secret).join(REDACTED);
}

/**
 * Recursively copy a value, redacting the secret from every string and
 * refusing to traverse dangerous prototype keys.
 */
export function redactDeep(value: unknown, secret: string | undefined, depth = 0): unknown {
  if (depth > 8) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactText(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactDeep(item, secret, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.getOwnPropertyNames(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor && "value" in descriptor) {
        out[key] = redactDeep(descriptor.value, secret, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/**
 * Single-flight token gate: concurrent callers share one refresh promise, so a
 * burst of parallel requests can never trigger a refresh stampede or leak
 * multiple in-flight tokens.
 */
export class TokenGate {
  private readonly source: () => string | Promise<string>;
  private cached: string | null = null;
  private inFlight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(source: () => string | Promise<string>) {
    this.source = source;
  }

  /** Number of upstream refreshes actually performed. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Resolve the token, refreshing at most once for concurrent callers. */
  current(): Promise<string> {
    if (this.cached !== null) {
      return Promise.resolve(this.cached);
    }
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    this.refreshCount += 1;
    const pending: Promise<string> = Promise.resolve()
      .then(() => this.source())
      .then((token) => {
        this.cached = token;
        return token;
      })
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = pending;
    return pending;
  }

  /** Drop the cached token (for example after a 401). */
  invalidate(): void {
    this.cached = null;
  }
}
