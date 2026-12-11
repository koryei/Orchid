/**
 * Defence-in-depth wrapper around {@link StorageSyncClient}.
 *
 * Every hostile input class is checked before anything leaves the process:
 * pinned base-URL origin (SSRF), traversal-free paths, CRLF-free headers and
 * query values, prototype-free bounded JSON bodies, single-flight OAuth
 * refresh, and token redaction in every surfaced error message.
 */
import { StorageSyncClient, type ClientOptions, type FetchLike, type QueryValue } from "./client";
import {
  assertSafeBaseUrl,
  assertSafePayload,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  setQueryParam,
} from "./security";

/** Largest accepted serialized request body, in characters. */
export const MAX_BODY_LENGTH = 1_000_000;

/** Options for {@link HardenedStorageSyncClient}. */
export interface HardenedClientOptions extends ClientOptions {
  /** OAuth refresh callback, invoked at most once per concurrent 401 burst. */
  readonly refreshToken?: () => Promise<string>;
}

interface TokenState {
  token: string | undefined;
  refresh: (() => Promise<string>) | undefined;
  inFlight: Promise<string> | null;
  refreshCalls: number;
  delegate: FetchLike;
  secrets: Set<string>;
}

function redactAll(message: string, secrets: ReadonlySet<string>): string {
  let result = message;
  for (const secret of secrets) {
    result = redactSecret(result, secret);
  }
  return result;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function hasTraversal(value: string): boolean {
  let probe = value;
  for (let round = 0; round < 3; round += 1) {
    if (/[/\\]/.test(probe) || /(^|\/)\.\.?(\/|$)/.test(probe) || probe.includes("..")) {
      return true;
    }
    const next = decodeOnce(probe);
    if (next === probe) {
      return false;
    }
    probe = next;
  }
  return false;
}

function pinBaseUrl(baseUrl: string): string {
  assertSafeBaseUrl(baseUrl);
  const url = new URL(baseUrl);
  const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
  return `${url.origin}${path}`;
}

function assertSafePath(path: string): void {
  if (/[\r\n\u0000]/.test(path)) {
    throw new Error("Invalid CRLF sequence in path");
  }
  if (path.startsWith("//") || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(path)) {
    throw new Error("Absolute URL in path rejected (SSRF blocked)");
  }
  const withoutQuery = path.split("?")[0] ?? path;
  if (withoutQuery.split("/").some((segment) => hasTraversal(segment))) {
    throw new Error("Path traversal segment rejected");
  }
}

function validateRequestInit(init: RequestInit | undefined): void {
  const headers = new Headers(init?.headers);
  headers.forEach((value, name) => {
    sanitizeHeaderName(name);
    sanitizeHeaderValue(value);
  });
  const body = init?.body;
  if (typeof body !== "string") {
    return;
  }
  if (body.length > MAX_BODY_LENGTH) {
    throw new Error("Request body too large");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new Error("Malformed request body");
  }
  assertSafePayload(parsed);
}

async function refreshOnce(state: TokenState): Promise<string> {
  if (state.refresh === undefined) {
    throw new Error("No refresh handler configured");
  }
  if (state.inFlight === null) {
    state.refreshCalls += 1;
    const pending = state.refresh().then((token) => {
      state.token = token;
      state.secrets.add(token);
      return token;
    });
    state.inFlight = pending.finally(() => {
      state.inFlight = null;
    });
  }
  return state.inFlight;
}

/** SDK client that refuses hostile inputs and serialises token refresh. */
export class HardenedStorageSyncClient extends StorageSyncClient {
  private readonly tokenState: TokenState;

  constructor(options: HardenedClientOptions = {}) {
    const { refreshToken, ...rest } = options;
    const secrets = new Set<string>();
    if (rest.token !== undefined) {
      secrets.add(rest.token);
    }
    const state: TokenState = {
      token: rest.token,
      refresh: refreshToken,
      inFlight: null,
      refreshCalls: 0,
      delegate: rest.fetch ?? globalThis.fetch,
      secrets,
    };
    const guardedFetch: FetchLike = async (input, init) => {
      validateRequestInit(init);
      try {
        const headers = new Headers(init?.headers);
        if (state.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(state.token)}`);
        }
        const first = await state.delegate(input, { ...init, headers });
        if (first.status !== 401 || state.refresh === undefined) {
          return first;
        }
        const refreshed = await refreshOnce(state);
        const retryHeaders = new Headers(headers);
        retryHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue(refreshed)}`);
        return await state.delegate(input, { ...init, headers: retryHeaders });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactAll(message, state.secrets));
      }
    };
    super({
      ...rest,
      baseUrl: rest.baseUrl === undefined ? undefined : pinBaseUrl(rest.baseUrl),
      fetch: guardedFetch,
    });
    this.tokenState = state;
  }

  /** Number of OAuth refresh calls performed so far (single flight). */
  get refreshCount(): number {
    return this.tokenState.refreshCalls;
  }

  /** Build a pinned-origin URL, refusing traversal paths and CRLF query values. */
  override buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const url = super.buildUrl(path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        setQueryParam(url, key, String(value));
      }
    }
    return url;
  }
}

/** Convenience factory mirroring `new HardenedStorageSyncClient(options)`. */
export function createHardenedClient(options: HardenedClientOptions = {}): HardenedStorageSyncClient {
  return new HardenedStorageSyncClient(options);
}
