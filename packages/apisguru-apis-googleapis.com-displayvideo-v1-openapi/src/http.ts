export type QueryValue = string | number | boolean | undefined | readonly string[];

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  retries?: number;
}

export interface OrchidConfig {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  headers: Headers;
  data: T;
}

export class OrchidError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`Orchid HTTP ${status}: ${body.slice(0, 200)}`);
    this.name = "OrchidError";
    this.status = status;
    this.body = body;
  }
}

/** Fill `{name}` placeholders of a path template from supplied parameters. */
export const buildPath = (
  template: string,
  params: Record<string, string | number> = {}
): string =>
  template.replace(/\{([^{}]+)\}/g, (_whole: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new OrchidError(0, `missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });

/** Serialize query values the way Google APIs expect (repeated keys for arrays). */
export const buildQuery = (query: Record<string, QueryValue> = {}): string => {
  const url = new URLSearchParams();
  for (const key of Object.keys(query).sort()) {
    const value = query[key];
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.append(key, item);
    } else {
      url.append(key, String(value));
    }
  }
  const text = url.toString();
  return text ? `?${text}` : "";
};

/** Retry-After aware backoff delay in milliseconds for a failed attempt. */
export const retryDelay = (attempt: number, retryAfterHeader?: string | null): number => {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds, 60) * 1000;
  }
  const base = 250 * 2 ** attempt;
  return Math.min(base, 30_000);
};

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

const sleep = (ms: number): Promise<void> =>
  ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));

/** One generic request function shared by every endpoint in the SDK. */
export const request = async <T>(
  config: OrchidConfig,
  method: string,
  template: string,
  options: RequestOptions = {}
): Promise<ApiResult<T>> => {
  const base = config.baseUrl ?? "https://displayvideo.googleapis.com";
  const url = `${base.replace(/\/+$/, "")}${buildPath(template, options.pathParams)}${
    buildQuery(options.query)
  }`;
  const doFetch = config.fetch ?? fetch;
  const headers = new Headers({ Accept: "application/json", ...config.headers, ...options.headers });
  if (config.accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${config.accessToken}`);
  }
  let payload: string | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    payload = JSON.stringify(options.body);
  }

  const maxRetries = options.retries ?? 0;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await doFetch(url, {
      method,
      headers,
      body: payload,
      signal: options.signal,
    });
    if (RETRYABLE.has(response.status) && attempt < maxRetries) {
      await sleep(retryDelay(attempt, response.headers.get("retry-after")));
      continue;
    }
    const text = await response.text();
    if (!response.ok) throw new OrchidError(response.status, text);
    const data = (text ? JSON.parse(text) : {}) as T;
    return { ok: response.ok, status: response.status, headers: response.headers, data };
  }
  throw new OrchidError(0, `request to ${template} exhausted ${maxRetries} retries`);
};
