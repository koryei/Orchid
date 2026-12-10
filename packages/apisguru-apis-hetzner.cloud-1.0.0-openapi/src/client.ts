/**
 * Zero-dependency TypeScript SDK for the Hetzner Cloud API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface EndpointParam {
  readonly name: string;
  readonly location: "path" | "query";
  readonly required: boolean;
  readonly type: "string" | "number" | "boolean";
}

export interface EndpointDetail extends SdkEndpoint {
  readonly params: readonly EndpointParam[];
  readonly hasBody: boolean;
}

/**
 * Compact endpoint table: "<METHOD> <path> [queryParam ...]".
 * A query token is `name`, `name:type` (number|boolean), or `name!` when required.
 */
const RAW_ENDPOINTS: readonly string[] = [
  "GET /actions id:number sort status",
  "GET /actions/{id}",
  "GET /certificates sort name label_selector type",
  "POST /certificates",
  "GET /certificates/{id}",
  "PUT /certificates/{id}",
  "DELETE /certificates/{id}",
  "GET /certificates/{id}/actions sort status",
  "POST /certificates/{id}/actions/retry",
  "GET /certificates/{id}/actions/{action_id}",
  "GET /datacenters name",
  "GET /datacenters/{id}",
  "GET /firewalls sort name label_selector",
  "POST /firewalls",
  "GET /firewalls/{id}",
  "PUT /firewalls/{id}",
  "DELETE /firewalls/{id}",
  "GET /firewalls/{id}/actions sort status",
  "POST /firewalls/{id}/actions/apply_to_resources",
  "POST /firewalls/{id}/actions/remove_from_resources",
  "POST /firewalls/{id}/actions/set_rules",
  "GET /firewalls/{id}/actions/{action_id}",
  "GET /floating_ips name label_selector sort",
  "POST /floating_ips",
  "GET /floating_ips/{id}",
  "PUT /floating_ips/{id}",
  "DELETE /floating_ips/{id}",
  "GET /floating_ips/{id}/actions sort status",
  "POST /floating_ips/{id}/actions/assign",
  "POST /floating_ips/{id}/actions/change_dns_ptr",
  "POST /floating_ips/{id}/actions/change_protection",
  "POST /floating_ips/{id}/actions/unassign",
  "GET /floating_ips/{id}/actions/{action_id}",
  "GET /images sort type status bound_to include_deprecated:boolean name label_selector architecture",
  "GET /images/{id}",
  "PUT /images/{id}",
  "DELETE /images/{id}",
  "GET /images/{id}/actions sort status",
  "POST /images/{id}/actions/change_protection",
  "GET /images/{id}/actions/{action_id}",
  "GET /isos name architecture include_architecture_wildcard:boolean",
  "GET /isos/{id}",
  "GET /load_balancer_types name",
  "GET /load_balancer_types/{id}",
  "GET /load_balancers sort name label_selector",
  "POST /load_balancers",
  "GET /load_balancers/{id}",
  "PUT /load_balancers/{id}",
  "DELETE /load_balancers/{id}",
  "GET /load_balancers/{id}/actions sort status",
  "POST /load_balancers/{id}/actions/add_service",
  "POST /load_balancers/{id}/actions/add_target",
  "POST /load_balancers/{id}/actions/attach_to_network",
  "POST /load_balancers/{id}/actions/change_algorithm",
  "POST /load_balancers/{id}/actions/change_dns_ptr",
  "POST /load_balancers/{id}/actions/change_protection",
  "POST /load_balancers/{id}/actions/change_type",
  "POST /load_balancers/{id}/actions/delete_service",
  "POST /load_balancers/{id}/actions/detach_from_network",
  "POST /load_balancers/{id}/actions/disable_public_interface",
  "POST /load_balancers/{id}/actions/enable_public_interface",
  "POST /load_balancers/{id}/actions/remove_target",
  "POST /load_balancers/{id}/actions/update_service",
  "GET /load_balancers/{id}/actions/{action_id}",
  "GET /load_balancers/{id}/metrics type! start! end! step",
  "GET /locations name",
  "GET /locations/{id}",
  "GET /networks name label_selector",
  "POST /networks",
  "GET /networks/{id}",
  "PUT /networks/{id}",
  "DELETE /networks/{id}",
  "GET /networks/{id}/actions sort status",
  "POST /networks/{id}/actions/add_route",
  "POST /networks/{id}/actions/add_subnet",
  "POST /networks/{id}/actions/change_ip_range",
  "POST /networks/{id}/actions/change_protection",
  "POST /networks/{id}/actions/delete_route",
  "POST /networks/{id}/actions/delete_subnet",
  "GET /networks/{id}/actions/{action_id}",
  "GET /placement_groups sort name label_selector type",
  "POST /placement_groups",
  "GET /placement_groups/{id}",
  "PUT /placement_groups/{id}",
  "DELETE /placement_groups/{id}",
  "GET /pricing",
  "GET /primary_ips name label_selector ip sort",
  "POST /primary_ips",
  "GET /primary_ips/{id}",
  "PUT /primary_ips/{id}",
  "DELETE /primary_ips/{id}",
  "POST /primary_ips/{id}/actions/assign",
  "POST /primary_ips/{id}/actions/change_dns_ptr",
  "POST /primary_ips/{id}/actions/change_protection",
  "POST /primary_ips/{id}/actions/unassign",
  "GET /server_types name",
  "GET /server_types/{id}",
  "GET /servers name label_selector sort status",
  "POST /servers",
  "GET /servers/{id}",
  "PUT /servers/{id}",
  "DELETE /servers/{id}",
  "GET /servers/{id}/actions sort status",
  "POST /servers/{id}/actions/add_to_placement_group",
  "POST /servers/{id}/actions/attach_iso",
  "POST /servers/{id}/actions/attach_to_network",
  "POST /servers/{id}/actions/change_alias_ips",
  "POST /servers/{id}/actions/change_dns_ptr",
  "POST /servers/{id}/actions/change_protection",
  "POST /servers/{id}/actions/change_type",
  "POST /servers/{id}/actions/create_image",
  "POST /servers/{id}/actions/detach_from_network",
  "POST /servers/{id}/actions/detach_iso",
  "POST /servers/{id}/actions/disable_backup",
  "POST /servers/{id}/actions/disable_rescue",
  "POST /servers/{id}/actions/enable_backup",
  "POST /servers/{id}/actions/enable_rescue",
  "POST /servers/{id}/actions/poweroff",
  "POST /servers/{id}/actions/poweron",
  "POST /servers/{id}/actions/reboot",
  "POST /servers/{id}/actions/rebuild",
  "POST /servers/{id}/actions/remove_from_placement_group",
  "POST /servers/{id}/actions/request_console",
  "POST /servers/{id}/actions/reset",
  "POST /servers/{id}/actions/reset_password",
  "POST /servers/{id}/actions/shutdown",
  "GET /servers/{id}/actions/{action_id}",
  "GET /servers/{id}/metrics type! start! end! step",
  "GET /ssh_keys sort name fingerprint label_selector",
  "POST /ssh_keys",
  "GET /ssh_keys/{id}",
  "PUT /ssh_keys/{id}",
  "DELETE /ssh_keys/{id}",
  "GET /volumes status sort name label_selector",
  "POST /volumes",
  "GET /volumes/{id}",
  "PUT /volumes/{id}",
  "DELETE /volumes/{id}",
  "GET /volumes/{id}/actions sort status",
  "POST /volumes/{id}/actions/attach",
  "POST /volumes/{id}/actions/change_protection",
  "POST /volumes/{id}/actions/detach",
  "POST /volumes/{id}/actions/resize",
  "GET /volumes/{id}/actions/{action_id}",
];

const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;

function operationIdFor(method: string, path: string): string {
  const slug = path
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}_${slug}`;
}

function parseQueryToken(token: string): EndpointParam {
  const required = token.endsWith("!");
  const trimmed = required ? token.slice(0, -1) : token;
  const [name = "", type] = trimmed.split(":");
  const resolved: EndpointParam["type"] =
    type === "number" ? "number" : type === "boolean" ? "boolean" : "string";
  return { name, location: "query", required, type: resolved };
}

function parseEndpoint(raw: string): EndpointDetail {
  const [method = "", path = "", ...queryTokens] = raw.split(" ");
  const params: EndpointParam[] = [];
  for (const match of path.matchAll(PATH_PARAM_PATTERN)) {
    const name = match[1];
    if (!name) continue;
    params.push({ name, location: "path", required: true, type: "string" });
  }
  for (const token of queryTokens) {
    params.push(parseQueryToken(token));
  }
  const hasBody = method === "POST" || method === "PUT" || method === "PATCH";
  return { method, path, operationId: operationIdFor(method, path), params, hasBody };
}

/** Every endpoint of the Hetzner Cloud API with its parameters. */
export const ENDPOINTS: readonly EndpointDetail[] = RAW_ENDPOINTS.map(parseEndpoint);

/** Flat manifest of every supported (METHOD, path) pair. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

export interface ClientOptions {
  baseUrl?: string;
  token?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export type QueryValue = string | number | boolean | undefined;

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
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

export const DEFAULT_BASE_URL = "https://api.hetzner.cloud/v1";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class HetznerCloudClient {
  private readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Render a relative API path into an absolute URL, rejecting origin changes. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const rendered = path.replace(PATH_PARAM_PATTERN, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const suffix = rendered.startsWith("/") ? rendered : `/${rendered}`;
    const url = new URL(`${base.origin}${prefix}${suffix}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.append(key, String(value));
      }
    }
    return url.toString();
  }

  /** Execute one API request with retries, timeouts and typed JSON parsing. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.token) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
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
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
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
    throw lastError;
  }
}

export function createClient(options: ClientOptions = {}): HetznerCloudClient {
  return new HetznerCloudClient(options);
}
