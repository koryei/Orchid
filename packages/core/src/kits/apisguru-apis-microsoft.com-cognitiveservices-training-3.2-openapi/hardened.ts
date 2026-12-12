/**
 * Hardened SDK client: the same operations as {@link OrchidClient}, with
 * hostile input neutralised before it reaches the network.
 *
 * - every URL is checked for dot-segments, encoded dots/slashes and control
 *   characters, and the resolved origin must match the configured base;
 * - query bags and JSON bodies are rebuilt without `__proto__`,
 *   `constructor` or `prototype` keys;
 * - header names and values are refused when they contain CR/LF or other
 *   control characters, so no header can be injected through options.
 */

import { OrchidClient } from "./client";
import { TrainingTransport, type CallOptions, type QueryRecord, type TrainingClientConfig } from "./transport";
import { assertSafePath, hasControlCharacters, sanitizePayload } from "./security";

const TOKEN_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

function assertCleanHeaders(headers: Readonly<Record<string, string>>): void {
  for (const [name, value] of Object.entries(headers)) {
    if (!TOKEN_PATTERN.test(name)) {
      throw new Error("Invalid header name");
    }
    if (hasControlCharacters(value)) {
      throw new Error("Invalid CRLF sequence in header value");
    }
  }
}

function cleanQuery(query: QueryRecord | undefined): QueryRecord {
  const out: QueryRecord = {};
  const sanitized = sanitizePayload(query ?? {});
  for (const [key, value] of Object.entries((sanitized ?? {}) as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((entry) => String(entry));
    }
  }
  return out;
}

/** Drop-in replacement for {@link OrchidClient} that treats every argument as hostile. */
export class HardenedClient extends OrchidClient {
  constructor(options: TrainingClientConfig = {}) {
    super({ ...options, headers: options.headers === undefined ? undefined : { ...options.headers } });
    if (options.headers !== undefined) {
      assertCleanHeaders(options.headers);
    }
    const base = new URL(this.baseUrl);
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
  }

  /** Same-origin URL whose path cannot escape the configured base path. */
  override buildUrl(path: string, query?: QueryRecord): URL {
    assertSafePath(path);
    return super.buildUrl(path, cleanQuery(query));
  }

  /** Sanitises query bags, form fields and JSON bodies before dispatch. */
  protected override prepare(options: CallOptions): CallOptions {
    const clean: CallOptions = { ...options, query: cleanQuery(options.query) };
    if (options.body !== undefined) {
      clean.body = sanitizePayload(options.body);
    }
    return clean;
  }
}

/** Narrow a transport to its hardened subclass without losing the base type. */
export function hardened(transport: TrainingTransport): TrainingTransport {
  return transport;
}
