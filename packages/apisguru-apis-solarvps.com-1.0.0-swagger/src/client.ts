/**
 * Zero-dependency TypeScript SDK for the Solar VPS public API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json };

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
}

export interface AddDnsRecordParams {
  name: string;
  type: string;
  content: string;
  ttl: string;
  prio: string;
}

export interface UpdateDnsRecordParams {
  id: string;
  name?: string;
  type?: string;
  content?: string;
  ttl?: string;
  prio?: string;
}

export interface OpenTicketParams {
  subject: string;
  contents: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: Json | undefined;

  constructor(message: string, status: number, body: Json | undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/contacts", operationId: "listContacts" },
  { method: "GET", path: "/dns/{domain}", operationId: "listDnsRecords" },
  { method: "POST", path: "/dns/{domain}/add", operationId: "addDnsRecord" },
  { method: "POST", path: "/dns/{domain}/delete", operationId: "deleteDnsRecord" },
  { method: "POST", path: "/dns/{domain}/update", operationId: "updateDnsRecord" },
  { method: "GET", path: "/domains", operationId: "listDomains" },
  { method: "POST", path: "/domains/add", operationId: "addDomain" },
  { method: "POST", path: "/domains/delete", operationId: "deleteDomain" },
  { method: "GET", path: "/key/generate", operationId: "generateApiKey" },
  { method: "GET", path: "/key/get", operationId: "getApiKey" },
  { method: "GET", path: "/pods", operationId: "listPods" },
  { method: "GET", path: "/pods/{podId}", operationId: "getPod" },
  { method: "GET", path: "/pods/{podId}/ping", operationId: "pingPod" },
  { method: "GET", path: "/pods/{podId}/{action}", operationId: "podAction" },
  { method: "GET", path: "/solarray", operationId: "listMonitors" },
  { method: "GET", path: "/solarray/critical", operationId: "listCriticalNotifications" },
  { method: "GET", path: "/tickets", operationId: "listTickets" },
  { method: "POST", path: "/tickets/{department}/add", operationId: "openTicket" },
  { method: "GET", path: "/tickets/{ticketId}", operationId: "getTicket" },
  { method: "POST", path: "/tickets/{ticketid}/update", operationId: "updateTicket" },
];

const DEFAULT_BASE_URL = "http://api.ss.solarvps.com";

function assertBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | undefined> | undefined
): string {
  const base = assertBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string): Json | undefined {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as Json;
  } catch {
    return text;
  }
}

export class SolarVpsClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request(
    method: string,
    template: string,
    options: RequestOptions = {}
  ): Promise<Json> {
    const path = fillPath(template, options.pathParams);
    const query: Record<string, string | number | boolean | undefined> = { ...(options.query ?? {}) };
    if (this.apiKey !== undefined && query.api_key === undefined) {
      query.api_key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, path, query);

    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const body = parseBody(await response.text());
        if (response.ok) {
          return body ?? null;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, body);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** GET /contacts — View all contacts under your account. */
  listContacts(): Promise<Json> {
    return this.request("GET", "/contacts");
  }

  /** GET /dns/{domain} — View all your records for a given domain. */
  listDnsRecords(domain: string): Promise<Json> {
    return this.request("GET", "/dns/{domain}", { pathParams: { domain } });
  }

  /** POST /dns/{domain}/add — Add dns record for given domain. */
  addDnsRecord(domain: string, params: AddDnsRecordParams): Promise<Json> {
    return this.request("POST", "/dns/{domain}/add", {
      pathParams: { domain },
      query: {
        name: params.name,
        type: params.type,
        content: params.content,
        ttl: params.ttl,
        prio: params.prio,
      },
    });
  }

  /** POST /dns/{domain}/delete — Delete dns record for a given domain. */
  deleteDnsRecord(domain: string, id: string): Promise<Json> {
    return this.request("POST", "/dns/{domain}/delete", {
      pathParams: { domain },
      query: { id },
    });
  }

  /** POST /dns/{domain}/update — Update dns record for a given domain. */
  updateDnsRecord(domain: string, params: UpdateDnsRecordParams): Promise<Json> {
    return this.request("POST", "/dns/{domain}/update", {
      pathParams: { domain },
      query: {
        id: params.id,
        name: params.name,
        type: params.type,
        content: params.content,
        ttl: params.ttl,
        prio: params.prio,
      },
    });
  }

  /** GET /domains — View all your domains managed by SolarVPS Distributed DNS. */
  listDomains(): Promise<Json> {
    return this.request("GET", "/domains");
  }

  /** POST /domains/add — Add domain to be managed by SolarVPS Distributed DNS. */
  addDomain(domain: string): Promise<Json> {
    return this.request("POST", "/domains/add", { query: { domain } });
  }

  /** POST /domains/delete — Delete domain from SolarVPS Distributed DNS. */
  deleteDomain(domain: string): Promise<Json> {
    return this.request("POST", "/domains/delete", { query: { domain } });
  }

  /** GET /key/generate — Generate API Key. */
  generateApiKey(username: string, password: string): Promise<Json> {
    return this.request("GET", "/key/generate", { query: { username, password } });
  }

  /** GET /key/get — Get API Key. */
  getApiKey(username: string, password: string): Promise<Json> {
    return this.request("GET", "/key/get", { query: { username, password } });
  }

  /** GET /pods — View all your pods. */
  listPods(): Promise<Json> {
    return this.request("GET", "/pods");
  }

  /** GET /pods/{podId} — View information on a specific pod. */
  getPod(podId: number): Promise<Json> {
    return this.request("GET", "/pods/{podId}", { pathParams: { podId } });
  }

  /** GET /pods/{podId}/ping — Ping your specified pod. */
  pingPod(podId: number): Promise<Json> {
    return this.request("GET", "/pods/{podId}/ping", { pathParams: { podId } });
  }

  /** GET /pods/{podId}/{action} — Perform action on a specific pod (reboot, shutdown, boot). */
  podAction(podId: number, action: string): Promise<Json> {
    return this.request("GET", "/pods/{podId}/{action}", { pathParams: { podId, action } });
  }

  /** GET /solarray — View all your monitors. */
  listMonitors(): Promise<Json> {
    return this.request("GET", "/solarray");
  }

  /** GET /solarray/critical — View all your critical notifications. */
  listCriticalNotifications(): Promise<Json> {
    return this.request("GET", "/solarray/critical");
  }

  /** GET /tickets — View all your tickets. */
  listTickets(): Promise<Json> {
    return this.request("GET", "/tickets");
  }

  /** POST /tickets/{department}/add — Open ticket with desired department. */
  openTicket(department: string, params: OpenTicketParams): Promise<Json> {
    return this.request("POST", "/tickets/{department}/add", {
      pathParams: { department },
      query: { subject: params.subject, contents: params.contents },
    });
  }

  /** GET /tickets/{ticketId} — View details on a specific ticket. */
  getTicket(ticketId: number): Promise<Json> {
    return this.request("GET", "/tickets/{ticketId}", { pathParams: { ticketId } });
  }

  /** POST /tickets/{ticketid}/update — Post a reply to a ticket. */
  updateTicket(ticketid: number, contents: string): Promise<Json> {
    return this.request("POST", "/tickets/{ticketid}/update", {
      pathParams: { ticketid },
      query: { contents },
    });
  }
}

export function createClient(options: ClientOptions = {}): SolarVpsClient {
  return new SolarVpsClient(options);
}
