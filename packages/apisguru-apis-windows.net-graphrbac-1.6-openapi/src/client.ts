/**
 * Zero-dependency TypeScript SDK for the Azure AD Graph RBAC API
 * (`apisguru-apis-windows.net-graphrbac-1.6-openapi`), built only on Web
 * Standards: `fetch`, `URL` and `AbortController`.
 *
 * Every operation lives in one compact route table; the client methods, the
 * endpoint manifest and the dispatch path are all generated from it.
 */
import type {
  ClientOptions,
  ClientSurface,
  DispatchOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  PathParams,
  Query,
  RequestOptions,
  TokenProvider,
} from "./types";

export type * from "./types";

/** Default Graph API version sent as the `api-version` query parameter. */
export const API_VERSION = "1.6";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://graph.windows.net";

const APPS = "/{tenantID}/applications";
const APP = `${APPS}/{applicationObjectId}`;
const DELETED = "/{tenantID}/deletedApplications";
const GROUPS = "/{tenantID}/groups";
const GROUP = `${GROUPS}/{objectId}`;
const SPS = "/{tenantID}/servicePrincipals";
const SP = `${SPS}/{objectId}`;
const USERS = "/{tenantID}/users";
const USER = `${USERS}/{upnOrObjectId}`;
const GRANTS = "/{tenantID}/oauth2PermissionGrants";
const DOMAINS = "/{tenantID}/domains";

/**
 * Single source of truth: `[operationId, method, path, clientMethod, flags]`.
 *
 * `flags` is a bit set: `1` query parameters, `2` JSON body, `4` empty response.
 */
const ROUTES = [
  ["Applications_List", "GET", APPS, "listApplications", 1],
  ["Applications_Create", "POST", APPS, "createApplication", 2],
  ["Applications_Delete", "DELETE", APP, "deleteApplication", 4],
  ["Applications_Get", "GET", APP, "getApplication", 0],
  ["Applications_Patch", "PATCH", APP, "patchApplication", 6],
  ["Applications_AddOwner", "POST", `${APP}/$links/owners`, "addApplicationOwner", 6],
  ["Applications_RemoveOwner", "DELETE", `${APP}/$links/owners/{ownerObjectId}`, "removeApplicationOwner", 4],
  ["Applications_ListKeyCredentials", "GET", `${APP}/keyCredentials`, "listApplicationKeyCredentials", 0],
  ["Applications_UpdateKeyCredentials", "PATCH", `${APP}/keyCredentials`, "updateApplicationKeyCredentials", 6],
  ["Applications_ListOwners", "GET", `${APP}/owners`, "listApplicationOwners", 0],
  ["Applications_ListPasswordCredentials", "GET", `${APP}/passwordCredentials`, "listApplicationPasswordCredentials", 0],
  ["Applications_UpdatePasswordCredentials", "PATCH", `${APP}/passwordCredentials`, "updateApplicationPasswordCredentials", 6],
  ["Applications_GetServicePrincipalsIdByAppId", "GET", "/{tenantID}/servicePrincipalsByAppId/{applicationID}/objectId", "getServicePrincipalIdByAppId", 0],
  ["DeletedApplications_List", "GET", DELETED, "listDeletedApplications", 1],
  ["DeletedApplications_HardDelete", "DELETE", `${DELETED}/{applicationObjectId}`, "hardDeleteApplication", 4],
  ["DeletedApplications_Restore", "POST", `${DELETED}/{objectId}/restore`, "restoreDeletedApplication", 0],
  ["Domains_List", "GET", DOMAINS, "listDomains", 1],
  ["Domains_Get", "GET", `${DOMAINS}/{domainName}`, "getDomain", 0],
  ["Objects_GetObjectsByObjectIds", "POST", "/{tenantID}/getObjectsByObjectIds", "getObjectsByObjectIds", 2],
  ["Groups_List", "GET", GROUPS, "listGroups", 1],
  ["Groups_Create", "POST", GROUPS, "createGroup", 2],
  ["Groups_AddMember", "POST", `${GROUPS}/{groupObjectId}/$links/members`, "addGroupMember", 6],
  ["Groups_RemoveMember", "DELETE", `${GROUPS}/{groupObjectId}/$links/members/{memberObjectId}`, "removeGroupMember", 4],
  ["Groups_Delete", "DELETE", GROUP, "deleteGroup", 4],
  ["Groups_Get", "GET", GROUP, "getGroup", 0],
  ["Groups_AddOwner", "POST", `${GROUP}/$links/owners`, "addGroupOwner", 6],
  ["Groups_RemoveOwner", "DELETE", `${GROUP}/$links/owners/{ownerObjectId}`, "removeGroupOwner", 4],
  ["Groups_GetMemberGroups", "POST", `${GROUP}/getMemberGroups`, "getGroupMemberGroups", 2],
  ["Groups_GetGroupMembers", "GET", `${GROUP}/members`, "getGroupMembers", 0],
  ["Groups_ListOwners", "GET", `${GROUP}/owners`, "listGroupOwners", 0],
  ["Groups_IsMemberOf", "POST", "/{tenantID}/isMemberOf", "isMemberOf", 2],
  ["SignedInUser_Get", "GET", "/{tenantID}/me", "getSignedInUser", 0],
  ["SignedInUser_ListOwnedObjects", "GET", "/{tenantID}/me/ownedObjects", "listSignedInUserOwnedObjects", 0],
  ["OAuth2PermissionGrant_List", "GET", GRANTS, "listOAuth2PermissionGrants", 1],
  ["OAuth2PermissionGrant_Create", "POST", GRANTS, "createOAuth2PermissionGrant", 2],
  ["OAuth2PermissionGrant_Delete", "DELETE", `${GRANTS}/{objectId}`, "deleteOAuth2PermissionGrant", 4],
  ["ServicePrincipals_List", "GET", SPS, "listServicePrincipals", 1],
  ["ServicePrincipals_Create", "POST", SPS, "createServicePrincipal", 2],
  ["ServicePrincipals_Delete", "DELETE", SP, "deleteServicePrincipal", 4],
  ["ServicePrincipals_Get", "GET", SP, "getServicePrincipal", 0],
  ["ServicePrincipals_Update", "PATCH", SP, "updateServicePrincipal", 6],
  ["ServicePrincipals_AddOwner", "POST", `${SP}/$links/owners`, "addServicePrincipalOwner", 6],
  ["ServicePrincipals_RemoveOwner", "DELETE", `${SP}/$links/owners/{ownerObjectId}`, "removeServicePrincipalOwner", 4],
  ["ServicePrincipals_ListAppRoleAssignedTo", "GET", `${SP}/appRoleAssignedTo`, "listServicePrincipalAppRoleAssignedTo", 0],
  ["ServicePrincipals_ListAppRoleAssignments", "GET", `${SP}/appRoleAssignments`, "listServicePrincipalAppRoleAssignments", 0],
  ["ServicePrincipals_ListKeyCredentials", "GET", `${SP}/keyCredentials`, "listServicePrincipalKeyCredentials", 0],
  ["ServicePrincipals_UpdateKeyCredentials", "PATCH", `${SP}/keyCredentials`, "updateServicePrincipalKeyCredentials", 6],
  ["ServicePrincipals_ListOwners", "GET", `${SP}/owners`, "listServicePrincipalOwners", 0],
  ["ServicePrincipals_ListPasswordCredentials", "GET", `${SP}/passwordCredentials`, "listServicePrincipalPasswordCredentials", 0],
  ["ServicePrincipals_UpdatePasswordCredentials", "PATCH", `${SP}/passwordCredentials`, "updateServicePrincipalPasswordCredentials", 6],
  ["Users_List", "GET", USERS, "listUsers", 1],
  ["Users_Create", "POST", USERS, "createUser", 2],
  ["Users_GetMemberGroups", "POST", `${USERS}/{objectId}/getMemberGroups`, "getUserMemberGroups", 2],
  ["Users_Delete", "DELETE", USER, "deleteUser", 4],
  ["Users_Get", "GET", USER, "getUser", 0],
  ["Users_Update", "PATCH", USER, "updateUser", 6],
] as const;

/** Union of every operation identifier implemented by the SDK. */
export type OperationId = (typeof ROUTES)[number][0];

/** Every operation defined in the OpenAPI document (paths + methods). */
export const SDK_ENDPOINTS: readonly (EndpointSpec & { readonly operationId: OperationId })[] =
  ROUTES.map(([operationId, method, path]) => ({ method, path, operationId }));

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status = 0;
  readonly body: unknown = undefined;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    Object.assign(this, { status, body });
  }
}

const RETRYABLE = /^(429|50[0234])$/;
const UNSAFE = /[/\\\0]|\.\.|%2e|%2f|%5c/i;
const PLACEHOLDER = /\{([^}]+)\}/g;
const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
const NAME_OK = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Validate a header name and value so no second header can be smuggled in. */
function hdr(name: string, value: string): string {
  if (!NAME_OK.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal and separator payloads. */
function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || UNSAFE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Deep-copy JSON input while dropping `__proto__`, `constructor` and
 * `prototype` keys, so untrusted payloads cannot pollute object prototypes.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (!FORBIDDEN.has(key)) {
        copy[key] = sanitizeJson(source[key], depth + 1);
      }
    }
    return copy;
  }
  return value;
}

/** Remove credentials from a message before it is surfaced to callers. */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let result = message
    .replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[redacted]")
    .replace(/((?:access_token|refresh_token|id_token|client_secret|password)=)[^&\s"']+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (secret.length > 0) {
      result = result.split(secret).join("[redacted]");
    }
  }
  return result;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Runtime signature of a generated client method. */
type Wrapper = (this: GraphClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Build one typed client method from its route descriptor.
 *
 * Argument order is `pathParams..., query | body, options` and mirrors the
 * hand-written wrappers of the generated SDK surface.
 */
function method(id: OperationId, path: string, flags: number): Wrapper {
  const names: string[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    const name = match[1] ?? "";
    if (name !== "tenantID") {
      names.push(name);
    }
  }
  const need = names.length + (flags & 1 ? 1 : 0) + (flags & 2 ? 1 : 0);
  return function (this: GraphClient, ...args: unknown[]): Promise<unknown> {
    const dispatch: DispatchOptions = args.length > need ? { ...(args.pop() as RequestOptions) } : {};
    if (names.length > 0) {
      const pathParams: Record<string, string> = {};
      names.forEach((name, index) => {
        pathParams[name] = String(args[index]);
      });
      dispatch.pathParams = pathParams;
    }
    let next = names.length;
    if (flags & 1) {
      dispatch.query = args[next++] as Query;
    }
    if (flags & 2) {
      dispatch.body = args[next];
    }
    if (flags & 4) {
      dispatch.expectEmpty = true;
    }
    return this.request(id, dispatch);
  };
}

/** Typed surface of every generated client method (see `ClientSurface`). */
export interface GraphClient extends ClientSurface {}

/**
 * Typed client for the Azure AD Graph RBAC API.
 *
 * The generated methods come from the `ClientSurface` interface, which this
 * class implements at runtime through the route table.
 *
 * @example
 * const client = new GraphClient({ tenantId: "contoso.onmicrosoft.com", accessToken: token });
 * const { value } = await client.listApplications({ "$filter": "startswith(displayName,'a')" });
 */
export class GraphClient {
  private readonly o: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.o = options;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * `{tenantID}` defaults to the configured tenant; every other placeholder
   * must be supplied in `pathParams` and is validated for traversal payloads.
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const root = this.o.baseUrl ?? DEFAULT_BASE_URL;
    const base = new URL(root.endsWith("/") ? root : `${root}/`);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const params: Record<string, string | number | undefined> = {};
    for (const [key, value] of Object.entries(pathParams ?? {})) {
      if (FORBIDDEN.has(key)) {
        throw new Error(`Unsafe path parameter name: ${key}`);
      }
      params[key] = value;
    }
    if (params.tenantID === undefined && this.o.tenantId !== undefined) {
      params.tenantID = this.o.tenantId;
    }
    const resolved = pathTemplate.replace(PLACEHOLDER, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base.origin}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.o.apiVersion ?? API_VERSION);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value != null && value !== "") {
        const text = String(value);
        if (text.length > 8192) {
          throw new Error("Query parameter too long");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = JsonObject>(operationId: OperationId, options: DispatchOptions = {}): Promise<TOut> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const { method: verb, path } = endpoint;
    const url = this.buildUrl(path, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));
    const max = this.o.maxRetries ?? 2;
    const delay = this.o.baseDelayMs ?? 50;
    const timeout = this.o.timeoutMs ?? 15_000;
    const fetchFn = this.o.fetch ?? globalThis.fetch;
    const provider = this.o.tokenProvider;
    const refresh = async (): Promise<string | undefined> =>
      provider === undefined ? this.o.accessToken : provider.getToken();
    let token = await refresh();

    for (let attempt = 0; attempt <= max; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const abort = (): void => controller.abort();
      options.signal?.addEventListener("abort", abort);
      try {
        const headers: Record<string, string> = { Accept: "application/json", ...this.o.headers, ...options.headers };
        for (const key of Object.keys(headers)) {
          headers[key] = hdr(key, headers[key] ?? "");
        }
        if (token !== undefined) {
          headers.Authorization = `Bearer ${hdr("Authorization", token)}`;
        }
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
        }

        const response = await fetchFn(url, {
          method: verb,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = text ? JSON.parse(text) : undefined;
        } catch {
          parsed = text;
        }

        if (response.ok) {
          return (options.expectEmpty || parsed === undefined ? undefined : parsed) as TOut;
        }
        if (RETRYABLE.test(`${response.status}`) && attempt < max) {
          const retryAfter = Number(response.headers.get("Retry-After"));
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : delay * (attempt + 1)
          );
          token = await refresh();
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${verb} ${path}`, [token ?? ""]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < max) {
          await sleep(delay * (attempt + 1));
          token = await refresh();
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, [token ?? ""]));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", abort);
      }
    }
    throw new Error(`Request failed: ${verb} ${path}`);
  }
}

/**
 * Create a single-flight token provider around an async token source.
 *
 * Concurrent callers await the same promise, so a burst of 429 responses can
 * never trigger parallel refreshes that invalidate each other's tokens. An
 * acquisition started before {@link TokenProvider.invalidate} can never
 * repopulate the cache afterwards: a generation counter discards its result.
 */
export function createTokenProvider(acquire: (signal?: AbortSignal) => Promise<string>): TokenProvider {
  let cached: string | undefined;
  let pending: Promise<string> | undefined;
  let generation = 0;
  return {
    getToken(signal?: AbortSignal): Promise<string> {
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
      if (pending === undefined) {
        const current = generation;
        const done = (): void => {
          if (current === generation) {
            pending = undefined;
          }
        };
        pending = acquire(signal).then(
          (token) => {
            done();
            if (current === generation) {
              cached = token;
            }
            return token;
          },
          (error: unknown) => {
            done();
            throw error;
          }
        );
      }
      return pending;
    },
    invalidate(): void {
      generation += 1;
      cached = undefined;
      pending = undefined;
    },
  };
}

const prototype = GraphClient.prototype as unknown as Record<string, Wrapper>;
for (const [id, , path, name, flags] of ROUTES) {
  prototype[name] = method(id, path, flags);
}

/** Convenience factory mirroring `new GraphClient(options)`. */
export function createClient(options: ClientOptions = {}): GraphClient {
  return new GraphClient(options);
}
