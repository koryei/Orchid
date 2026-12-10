/**
 * Zero-dependency TypeScript SDK for the Alexa For Business API (2017-11-09).
 *
 * Every operation is an AWS JSON 1.1 `POST` whose path selects the operation
 * (`/#X-Amz-Target=AlexaForBusiness.<Operation>`) and whose `X-Amz-Target`
 * header names it. Built only on Web Standards: fetch, URL, URLSearchParams,
 * Headers and AbortController.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Loose JSON object used for free-form request payloads and responses. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AlexaForBusinessClient}. */
export interface AlexaForBusinessClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AlexaForBusinessError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AlexaForBusinessError";
    this.status = status;
    this.body = body;
  }
}

export const SERVICE_NAME = "AlexaForBusiness";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://a4b.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Operation identifiers of the Alexa For Business API, in spec order. */
export const OPERATIONS = [
  "ApproveSkill",
  "AssociateContactWithAddressBook",
  "AssociateDeviceWithNetworkProfile",
  "AssociateDeviceWithRoom",
  "AssociateSkillGroupWithRoom",
  "AssociateSkillWithSkillGroup",
  "AssociateSkillWithUsers",
  "CreateAddressBook",
  "CreateBusinessReportSchedule",
  "CreateConferenceProvider",
  "CreateContact",
  "CreateGatewayGroup",
  "CreateNetworkProfile",
  "CreateProfile",
  "CreateRoom",
  "CreateSkillGroup",
  "CreateUser",
  "DeleteAddressBook",
  "DeleteBusinessReportSchedule",
  "DeleteConferenceProvider",
  "DeleteContact",
  "DeleteDevice",
  "DeleteDeviceUsageData",
  "DeleteGatewayGroup",
  "DeleteNetworkProfile",
  "DeleteProfile",
  "DeleteRoom",
  "DeleteRoomSkillParameter",
  "DeleteSkillAuthorization",
  "DeleteSkillGroup",
  "DeleteUser",
  "DisassociateContactFromAddressBook",
  "DisassociateDeviceFromRoom",
  "DisassociateSkillFromSkillGroup",
  "DisassociateSkillFromUsers",
  "DisassociateSkillGroupFromRoom",
  "ForgetSmartHomeAppliances",
  "GetAddressBook",
  "GetConferencePreference",
  "GetConferenceProvider",
  "GetContact",
  "GetDevice",
  "GetGateway",
  "GetGatewayGroup",
  "GetInvitationConfiguration",
  "GetNetworkProfile",
  "GetProfile",
  "GetRoom",
  "GetRoomSkillParameter",
  "GetSkillGroup",
  "ListBusinessReportSchedules",
  "ListConferenceProviders",
  "ListDeviceEvents",
  "ListGatewayGroups",
  "ListGateways",
  "ListSkills",
  "ListSkillsStoreCategories",
  "ListSkillsStoreSkillsByCategory",
  "ListSmartHomeAppliances",
  "ListTags",
  "PutConferencePreference",
  "PutInvitationConfiguration",
  "PutRoomSkillParameter",
  "PutSkillAuthorization",
  "RegisterAVSDevice",
  "RejectSkill",
  "ResolveRoom",
  "RevokeInvitation",
  "SearchAddressBooks",
  "SearchContacts",
  "SearchDevices",
  "SearchNetworkProfiles",
  "SearchProfiles",
  "SearchRooms",
  "SearchSkillGroups",
  "SearchUsers",
  "SendAnnouncement",
  "SendInvitation",
  "StartDeviceSync",
  "StartSmartHomeApplianceDiscovery",
  "TagResource",
  "UntagResource",
  "UpdateAddressBook",
  "UpdateBusinessReportSchedule",
  "UpdateConferenceProvider",
  "UpdateContact",
  "UpdateDevice",
  "UpdateGateway",
  "UpdateGatewayGroup",
  "UpdateNetworkProfile",
  "UpdateProfile",
  "UpdateRoom",
  "UpdateSkillGroup",
] as const;

/** Union of every operation identifier. */
export type OperationId = (typeof OPERATIONS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_NAME}.${operationId}`,
  operationId,
}));

/** Operations that also accept `MaxResults`/`NextToken` as query parameters. */
const QUERY_PARAM_OPERATIONS: ReadonlySet<string> = new Set<OperationId>([
  "ListBusinessReportSchedules",
  "ListConferenceProviders",
  "ListDeviceEvents",
  "ListGatewayGroups",
  "ListGateways",
  "ListSkills",
  "ListSkillsStoreCategories",
  "ListSkillsStoreSkillsByCategory",
  "ListSmartHomeAppliances",
  "ListTags",
  "SearchAddressBooks",
  "SearchContacts",
  "SearchDevices",
  "SearchNetworkProfiles",
  "SearchProfiles",
  "SearchRooms",
  "SearchSkillGroups",
  "SearchUsers",
]);

function queryPath(operationId: OperationId, path: string, body: JsonObject): string {
  if (!QUERY_PARAM_OPERATIONS.has(operationId)) {
    return path;
  }
  const maxResults = body["MaxResults"];
  const nextToken = body["NextToken"];
  return appendQuery(path, {
    MaxResults:
      typeof maxResults === "number" || typeof maxResults === "string" ? maxResults : undefined,
    NextToken: typeof nextToken === "string" ? nextToken : undefined,
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { raw: text };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** One callable SDK method per operation. */
export type OperationMethod = (body?: JsonObject, options?: RequestOptions) => Promise<JsonObject>;

/** The full operation surface, keyed by operation identifier. */
export type Operations = { readonly [K in OperationId]: OperationMethod };

/**
 * Client for the Alexa For Business API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place; every operation is a thin dispatch over {@link AlexaForBusinessClient.invoke}.
 */
export class AlexaForBusinessClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AlexaForBusinessClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://a4b.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Invokes one operation by identifier.
   *
   * @param operationId one of {@link OPERATIONS}
   * @param body AWS JSON 1.1 request payload
   */
  async invoke<T extends JsonObject = JsonObject>(
    operationId: OperationId,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const url = this.buildUrl(queryPath(operationId, endpoint.path, body));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_NAME}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AlexaForBusinessError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AlexaForBusinessError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** The operation surface as named, typed methods. */
  readonly operations: Operations = (() => {
    const table: Record<string, OperationMethod> = {};
    for (const operationId of OPERATIONS) {
      table[operationId] = (body: JsonObject = {}, options?: RequestOptions) =>
        this.invoke(operationId, body, options);
    }
    return table as Operations;
  })();
}

/** Creates a client with the given configuration. */
export function createClient(config: AlexaForBusinessClientConfig = {}): AlexaForBusinessClient {
  return new AlexaForBusinessClient(config);
}
