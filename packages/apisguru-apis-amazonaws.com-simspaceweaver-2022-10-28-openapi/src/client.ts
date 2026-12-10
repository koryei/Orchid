export type JsonObject = Record<string, unknown>;

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SimSpaceWeaverConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  getAuthHeader?: () => string | undefined | Promise<string | undefined>;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | readonly string[] | undefined>;
  body?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

export const SDK_ENDPOINTS = [
  { method: "POST", path: "/createsnapshot", operationId: "CreateSnapshot" },
  { method: "DELETE", path: "/deleteapp#app&domain&simulation", operationId: "DeleteApp" },
  { method: "DELETE", path: "/deletesimulation#simulation", operationId: "DeleteSimulation" },
  { method: "GET", path: "/describeapp#app&domain&simulation", operationId: "DescribeApp" },
  { method: "GET", path: "/describesimulation#simulation", operationId: "DescribeSimulation" },
  { method: "GET", path: "/listapps#simulation", operationId: "ListApps" },
  { method: "GET", path: "/listsimulations", operationId: "ListSimulations" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/startapp", operationId: "StartApp" },
  { method: "POST", path: "/startclock", operationId: "StartClock" },
  { method: "POST", path: "/startsimulation", operationId: "StartSimulation" },
  { method: "POST", path: "/stopapp", operationId: "StopApp" },
  { method: "POST", path: "/stopclock", operationId: "StopClock" },
  { method: "POST", path: "/stopsimulation", operationId: "StopSimulation" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
] as const satisfies readonly EndpointSpec[];

export function baseUrlForRegion(region: string = DEFAULT_REGION): string {
  return `https://simspaceweaver.${region}.amazonaws.com`;
}

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (/[\r\n\u0000]/.test(raw)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  return encodeURIComponent(raw);
}

function resolvePath(template: string, pathParams?: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

function buildUrl(
  baseUrl: string,
  template: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, string | number | readonly string[] | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = resolvePath(template, pathParams);
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export class SimSpaceWeaverClient {
  private readonly config: SimSpaceWeaverConfig;

  constructor(config: SimSpaceWeaverConfig = {}) {
    this.config = config;
  }

  get baseUrl(): string {
    return this.config.baseUrl ?? baseUrlForRegion(this.config.region ?? DEFAULT_REGION);
  }

  private async send<T>(method: string, template: string, opts: RequestOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const timeoutMs = this.config.timeoutMs ?? 30_000;
    const url = buildUrl(this.baseUrl, template, opts.pathParams, opts.query);
    let lastError: unknown = new Error("request failed");

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeader(value));
      }
      if (this.config.getAuthHeader) {
        const auth = await this.config.getAuthHeader();
        if (auth) headers.set("Authorization", sanitizeHeader(auth));
      }
      let payload: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        const err = new ApiError(`HTTP ${response.status}`, response.status, parsed);
        if (!retryable || attempt === maxRetries) throw err;
        lastError = err;
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : 25 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      } catch (error) {
        clearTimeout(timer);
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) throw error;
        lastError = error;
        if (attempt === maxRetries) throw error;
        await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
      }
    }
    throw lastError;
  }

  createSnapshot(body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/createsnapshot", { body });
  }

  deleteApp(params: { app: string; domain: string; simulation: string }): Promise<JsonObject> {
    return this.send("DELETE", "/deleteapp", { query: { ...params } });
  }

  deleteSimulation(params: { simulation: string }): Promise<JsonObject> {
    return this.send("DELETE", "/deletesimulation", { query: { ...params } });
  }

  describeApp(params: { app: string; domain: string; simulation: string }): Promise<JsonObject> {
    return this.send("GET", "/describeapp", { query: { ...params } });
  }

  describeSimulation(params: { simulation: string }): Promise<JsonObject> {
    return this.send("GET", "/describesimulation", { query: { ...params } });
  }

  listApps(params: {
    simulation: string;
    domain?: string;
    maxResults?: number;
    nextToken?: string;
    MaxResults?: string;
    NextToken?: string;
  }): Promise<JsonObject> {
    const { simulation, domain, maxResults, nextToken, MaxResults, NextToken } = params;
    return this.send("GET", "/listapps", {
      query: { simulation, domain, maxResults, nextToken, MaxResults, NextToken },
    });
  }

  listSimulations(params: {
    maxResults?: number;
    nextToken?: string;
    MaxResults?: string;
    NextToken?: string;
  } = {}): Promise<JsonObject> {
    const { maxResults, nextToken, MaxResults, NextToken } = params;
    return this.send("GET", "/listsimulations", { query: { maxResults, nextToken, MaxResults, NextToken } });
  }

  listTagsForResource(resourceArn: string): Promise<JsonObject> {
    return this.send("GET", "/tags/{ResourceArn}", { pathParams: { ResourceArn: resourceArn } });
  }

  tagResource(resourceArn: string, body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/tags/{ResourceArn}", { pathParams: { ResourceArn: resourceArn }, body });
  }

  untagResource(resourceArn: string, tagKeys: readonly string[]): Promise<JsonObject> {
    return this.send("DELETE", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: resourceArn },
      query: { tagKeys },
    });
  }

  startApp(body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/startapp", { body });
  }

  startClock(body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/startclock", { body });
  }

  startSimulation(body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/startsimulation", { body });
  }

  stopApp(body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/stopapp", { body });
  }

  stopClock(body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/stopclock", { body });
  }

  stopSimulation(body: JsonObject): Promise<JsonObject> {
    return this.send("POST", "/stopsimulation", { body });
  }
}

export function createClient(config: SimSpaceWeaverConfig = {}): SimSpaceWeaverClient {
  return new SimSpaceWeaverClient(config);
}
