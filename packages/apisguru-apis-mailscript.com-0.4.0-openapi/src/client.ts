/**
 * Zero-dependency TypeScript SDK for the Mailscript API (v0.4.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/actions", operationId: "getAllActions" },
  { method: "POST", path: "/actions", operationId: "addAction" },
  { method: "DELETE", path: "/actions/{action}", operationId: "deleteAction" },
  { method: "PUT", path: "/actions/{action}", operationId: "updateAction" },
  { method: "GET", path: "/addresses", operationId: "getAllAddresses" },
  { method: "POST", path: "/addresses", operationId: "addAddress" },
  { method: "DELETE", path: "/addresses/{address}", operationId: "deleteAddress" },
  { method: "GET", path: "/addresses/{address}/keys", operationId: "getAllKeys" },
  { method: "POST", path: "/addresses/{address}/keys", operationId: "addKey" },
  { method: "DELETE", path: "/addresses/{address}/keys/{key}", operationId: "deleteKey" },
  { method: "GET", path: "/addresses/{address}/keys/{key}", operationId: "getKey" },
  { method: "PUT", path: "/addresses/{address}/keys/{key}", operationId: "updateKey" },
  { method: "GET", path: "/daemons/{daemon}/token", operationId: "getDaemonToken" },
  { method: "GET", path: "/domains", operationId: "getAllDomains" },
  { method: "POST", path: "/domains", operationId: "addDomain" },
  { method: "GET", path: "/domains/verify/{domain}", operationId: "getDomainVerify" },
  { method: "POST", path: "/domains/verify/{domain}", operationId: "CheckDomainVerify" },
  { method: "DELETE", path: "/domains/{domain}", operationId: "removeDomainVerify" },
  { method: "GET", path: "/inputs", operationId: "getAllInputs" },
  { method: "GET", path: "/integrations", operationId: "getAllIntegrations" },
  { method: "DELETE", path: "/integrations/{integration}", operationId: "deleteIntegration" },
  { method: "POST", path: "/send", operationId: "send" },
  { method: "GET", path: "/triggers", operationId: "getAllTriggers" },
  { method: "POST", path: "/triggers", operationId: "addTrigger" },
  { method: "DELETE", path: "/triggers/{trigger}", operationId: "deleteTrigger" },
  { method: "PUT", path: "/triggers/{trigger}", operationId: "updateTrigger" },
  { method: "GET", path: "/user", operationId: "getAuthenticatedUser" },
  { method: "PUT", path: "/user", operationId: "updateUser" },
  { method: "GET", path: "/verifications", operationId: "getAllVerifications" },
  { method: "POST", path: "/verifications", operationId: "addVerification" },
  { method: "POST", path: "/verifications/{verification}/verify", operationId: "verify" },
  { method: "GET", path: "/workflows", operationId: "getAllWorkflows" },
  { method: "POST", path: "/workflows", operationId: "addWorkflow" },
  { method: "POST", path: "/workflows/set", operationId: "setWorkflow" },
  { method: "DELETE", path: "/workflows/{workflow}", operationId: "deleteWorkflow" },
  { method: "PUT", path: "/workflows/{workflow}", operationId: "updateWorkflow" },
  { method: "GET", path: "/workspaces", operationId: "getAllWorkspaces" },
  { method: "POST", path: "/workspaces", operationId: "addWorkspace" },
];

export interface ErrorResponse {
  error: string;
}

export interface Key {
  id: string;
  name: string;
  read: boolean;
  write: boolean;
  createdBy: string;
  createdAt: string;
}

export interface AddKeyRequest {
  name: string;
  read: boolean;
  write: boolean;
}

export type UpdateKeyRequest = AddKeyRequest;

export interface AddKeyResponse {
  id?: string;
}

export interface User {
  id: string;
  displayName: string;
  email: string;
  createdAt: string;
  photoURL?: string;
}

export interface UpdateUserRequest {
  displayName: string;
}

export interface Address {
  id: string;
  owner: string;
  createdAt: string;
  createdBy: string;
  displayName?: string;
}

export interface AddAddressRequest {
  address: string;
}

export interface DomainRecord {
  type: string;
  name: string;
  value: string;
}

export interface DomainResponse {
  domain: string;
  records: DomainRecord[];
}

export interface AddDomainRequest {
  domain: string;
}

export interface CheckDomainVerify {
  domain: string;
  success: boolean;
}

export interface Criteria {
  domain?: string;
  from?: string;
  hasAttachments?: boolean;
  hasTheWords?: string;
  sentTo?: string;
  subjectContains?: string;
}

export interface CriteriaOperand {
  and?: string[];
  or?: string[];
}

export interface Trigger {
  id: string;
  owner: string;
  createdAt: string;
  createdBy: string;
  name: string;
  criteria: Criteria;
  displayName?: string;
}

export interface AddTriggerRequest {
  name: string;
  criteria: Criteria | CriteriaOperand;
}

export interface AddTriggerResponse {
  id: string;
}

export interface Workflow {
  id: string;
  name: string;
  owner: string;
  createdAt: string;
  createdBy: string;
  input: string;
  trigger: string;
  action: string;
  active?: boolean;
}

export interface AddWorkflowRequest {
  name: string;
  input: string;
  action: string;
  active?: boolean;
  trigger?: string;
}

export interface KeyValuePair {
  key: string;
  value: string;
}

export interface SetWorkflowRequest {
  id?: string;
  pairs?: KeyValuePair[];
}

export interface Workspace {
  id: string;
  owner: string;
  createdAt: string;
  createdBy: string;
}

export interface AddWorkspaceRequest {
  workspace: string;
}

export interface SendRequest {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface Integration {
  id: string;
  type: string;
  createdAt: string;
}

export interface VerificationEmail {
  id?: string;
  email?: string;
  type?: string;
  verified?: boolean;
  verifiedAt?: string;
  verifiedBy?: string;
}

export interface VerificationSms {
  id?: string;
  sms?: string;
  type?: string;
  verified?: boolean;
  verifiedAt?: string;
  verifiedBy?: string;
}

export interface AddEmailVerificationRequest {
  type: "email";
  email: string;
}

export interface AddSmsVerificationRequest {
  type: "sms";
  sms: string;
}

export type AddVerificationRequest = AddEmailVerificationRequest | AddSmsVerificationRequest;

export interface AddVerificationResponse {
  id: string;
}

export interface VerifyEmailRequest {
  email: string;
  code: string;
}

export interface VerifySmsRequest {
  sms: string;
  code: string;
}

export type VerifyRequest = VerifyEmailRequest | VerifySmsRequest;

export interface DaemonToken {
  token: string;
}

export interface ActionConfig {
  type?: string;
  subject?: string;
  html?: string;
  text?: string;
}

export interface ActionSend {
  id: string;
  name: string;
  owner: string;
  createdAt: string;
  createdBy: string;
  output?: string;
  config?: ActionConfig;
}

export interface ActionCombine {
  id: string;
  name: string;
  owner: string;
  createdAt: string;
  createdBy: string;
  list?: string[];
}

export interface AddActionRequest {
  name: string;
  type?: string;
  config?: Record<string, unknown>;
  list?: string[];
}

export interface AddActionResponse {
  id: string;
}

export interface MailscriptEmailInput {
  id: string;
  name: string;
  type: string;
  owner: string;
  createdAt: string;
  createdBy: string;
  address: string;
}

export interface GetAllActionsResponse {
  list: Array<ActionSend | ActionCombine>;
}

export interface GetAllAddressesResponse {
  list: Address[];
}

export interface GetAllDomainsResponse {
  id?: string[];
  list?: string[];
}

export interface GetAllInputsResponse {
  list: MailscriptEmailInput[];
}

export interface GetAllIntegrationsResponse {
  list: Integration[];
}

export interface GetAllKeysResponse {
  list: Key[];
}

export interface GetAllTriggersResponse {
  list: Trigger[];
}

export interface GetAllVerificationsResponse {
  list: Array<VerificationEmail | VerificationSms>;
}

export interface GetAllWorkflowsResponse {
  list: Workflow[];
}

export interface GetAllWorkspacesResponse {
  list: Workspace[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  token?: string;
  getToken?: () => string | undefined | Promise<string | undefined>;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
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

const DEFAULT_BASE_URL = "https://api.mailscript.com/v2";

function safeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function safePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: Record<string, string> | undefined,
  query: Record<string, string | undefined> | undefined
): string {
  const base = safeBaseUrl(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return safePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, value);
      }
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

export class MailscriptClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly token: string | undefined;
  private readonly getToken: (() => string | undefined | Promise<string | undefined>) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.getToken = options.getToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level escape hatch used by the MCP tool handlers. */
  dispatch<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(method, path, options);
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.pathParams, options.query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const bearer = this.getToken ? await this.getToken() : this.token;
      if (bearer) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${bearer}`));
      }
      let bodyText: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        bodyText = JSON.stringify(options.body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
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

  getAllActions(): Promise<GetAllActionsResponse> {
    return this.request("GET", "/actions");
  }

  addAction(body: AddActionRequest): Promise<AddActionResponse> {
    return this.request("POST", "/actions", { body });
  }

  deleteAction(action: string): Promise<void> {
    return this.request("DELETE", "/actions/{action}", { pathParams: { action } });
  }

  updateAction(action: string, body: AddActionRequest): Promise<Key> {
    return this.request("PUT", "/actions/{action}", { pathParams: { action }, body });
  }

  getAllAddresses(): Promise<GetAllAddressesResponse> {
    return this.request("GET", "/addresses");
  }

  addAddress(body: AddAddressRequest): Promise<void> {
    return this.request("POST", "/addresses", { body });
  }

  deleteAddress(address: string): Promise<void> {
    return this.request("DELETE", "/addresses/{address}", { pathParams: { address } });
  }

  getAllKeys(address: string): Promise<GetAllKeysResponse> {
    return this.request("GET", "/addresses/{address}/keys", { pathParams: { address } });
  }

  addKey(address: string, body: AddKeyRequest): Promise<AddKeyResponse> {
    return this.request("POST", "/addresses/{address}/keys", { pathParams: { address }, body });
  }

  deleteKey(address: string, key: string): Promise<void> {
    return this.request("DELETE", "/addresses/{address}/keys/{key}", { pathParams: { address, key } });
  }

  getKey(address: string, key: string): Promise<Key> {
    return this.request("GET", "/addresses/{address}/keys/{key}", { pathParams: { address, key } });
  }

  updateKey(address: string, key: string, body: UpdateKeyRequest): Promise<Key> {
    return this.request("PUT", "/addresses/{address}/keys/{key}", { pathParams: { address, key }, body });
  }

  getDaemonToken(daemon: string): Promise<DaemonToken> {
    return this.request("GET", "/daemons/{daemon}/token", { pathParams: { daemon } });
  }

  getAllDomains(): Promise<GetAllDomainsResponse> {
    return this.request("GET", "/domains");
  }

  addDomain(body: AddDomainRequest): Promise<DomainResponse> {
    return this.request("POST", "/domains", { body });
  }

  getDomainVerify(domain: string): Promise<DomainResponse> {
    return this.request("GET", "/domains/verify/{domain}", { pathParams: { domain } });
  }

  checkDomainVerify(domain: string): Promise<CheckDomainVerify> {
    return this.request("POST", "/domains/verify/{domain}", { pathParams: { domain } });
  }

  removeDomainVerify(domain: string): Promise<void> {
    return this.request("DELETE", "/domains/{domain}", { pathParams: { domain } });
  }

  getAllInputs(name?: string): Promise<GetAllInputsResponse> {
    return this.request("GET", "/inputs", { query: { name } });
  }

  getAllIntegrations(): Promise<GetAllIntegrationsResponse> {
    return this.request("GET", "/integrations");
  }

  deleteIntegration(integration: string): Promise<void> {
    return this.request("DELETE", "/integrations/{integration}", { pathParams: { integration } });
  }

  send(body: SendRequest): Promise<void> {
    return this.request("POST", "/send", { body });
  }

  getAllTriggers(): Promise<GetAllTriggersResponse> {
    return this.request("GET", "/triggers");
  }

  addTrigger(body: AddTriggerRequest): Promise<AddTriggerResponse> {
    return this.request("POST", "/triggers", { body });
  }

  deleteTrigger(trigger: string): Promise<void> {
    return this.request("DELETE", "/triggers/{trigger}", { pathParams: { trigger } });
  }

  updateTrigger(trigger: string, body: AddTriggerRequest): Promise<void> {
    return this.request("PUT", "/triggers/{trigger}", { pathParams: { trigger }, body });
  }

  getAuthenticatedUser(): Promise<User> {
    return this.request("GET", "/user");
  }

  updateUser(body: UpdateUserRequest): Promise<void> {
    return this.request("PUT", "/user", { body });
  }

  getAllVerifications(): Promise<GetAllVerificationsResponse> {
    return this.request("GET", "/verifications");
  }

  addVerification(body: AddVerificationRequest): Promise<AddVerificationResponse> {
    return this.request("POST", "/verifications", { body });
  }

  verify(verification: string, body: VerifyRequest): Promise<void> {
    return this.request("POST", "/verifications/{verification}/verify", {
      pathParams: { verification },
      body,
    });
  }

  getAllWorkflows(): Promise<GetAllWorkflowsResponse> {
    return this.request("GET", "/workflows");
  }

  addWorkflow(body: AddWorkflowRequest): Promise<void> {
    return this.request("POST", "/workflows", { body });
  }

  setWorkflow(body: SetWorkflowRequest): Promise<void> {
    return this.request("POST", "/workflows/set", { body });
  }

  deleteWorkflow(workflow: string): Promise<void> {
    return this.request("DELETE", "/workflows/{workflow}", { pathParams: { workflow } });
  }

  updateWorkflow(workflow: string, body: AddWorkflowRequest): Promise<void> {
    return this.request("PUT", "/workflows/{workflow}", { pathParams: { workflow }, body });
  }

  getAllWorkspaces(): Promise<GetAllWorkspacesResponse> {
    return this.request("GET", "/workspaces");
  }

  addWorkspace(body: AddWorkspaceRequest): Promise<void> {
    return this.request("POST", "/workspaces", { body });
  }
}

export function createClient(options: ClientOptions = {}): MailscriptClient {
  return new MailscriptClient(options);
}
