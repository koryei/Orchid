import { utf8Length } from "./client-head";
import {
  MAX_BODY_BYTES,
  SingleFlight,
  assertSafeHeader,
  assertSafePath,
  assertSafePayload,
  assertSafeSegment,
  redactText,
  redactValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VC = "/voice-connectors";
const VCG = "/voice-connector-groups";
const PN = "/phone-numbers";
const PNO = "/phone-number-orders";
const SMA = "/sip-media-applications";
const SR = "/sip-rules";
const VP = "/voice-profiles";
const VPD = "/voice-profile-domains";
const TAGS = "/tags";
const VCID = "{voiceConnectorId}";
const VCGID = "{voiceConnectorGroupId}";
const PNID = "{phoneNumberId}";
const SMAID = "{sipMediaApplicationId}";
const SRID = "{sipRuleId}";
const PSID = "{proxySessionId}";
const VPID = "{VoiceProfileId}";
const VPDID = "{VoiceProfileDomainId}";
const CREDS = `${VC}/${VCID}/termination/credentials`;

/** Compact `[method, path, operationId]` route table backing {@link SDK_ENDPOINTS}. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", `${VC}/${VCID}#operation=associate-phone-numbers`, "AssociatePhoneNumbersWithVoiceConnector"],
  ["POST", `${VCG}/${VCGID}#operation=associate-phone-numbers`, "AssociatePhoneNumbersWithVoiceConnectorGroup"],
  ["POST", `${PN}#operation=batch-delete`, "BatchDeletePhoneNumber"],
  ["POST", `${PN}#operation=batch-update`, "BatchUpdatePhoneNumber"],
  ["POST", PNO, "CreatePhoneNumberOrder"],
  ["GET", PNO, "ListPhoneNumberOrders"],
  ["POST", `${VC}/${VCID}/proxy-sessions`, "CreateProxySession"],
  ["GET", `${VC}/${VCID}/proxy-sessions`, "ListProxySessions"],
  ["POST", SMA, "CreateSipMediaApplication"],
  ["GET", SMA, "ListSipMediaApplications"],
  ["POST", `${SMA}/${SMAID}/calls`, "CreateSipMediaApplicationCall"],
  ["POST", SR, "CreateSipRule"],
  ["GET", SR, "ListSipRules"],
  ["POST", VC, "CreateVoiceConnector"],
  ["GET", VC, "ListVoiceConnectors"],
  ["POST", VCG, "CreateVoiceConnectorGroup"],
  ["GET", VCG, "ListVoiceConnectorGroups"],
  ["POST", VP, "CreateVoiceProfile"],
  ["POST", VPD, "CreateVoiceProfileDomain"],
  ["GET", VPD, "ListVoiceProfileDomains"],
  ["DELETE", `${PN}/${PNID}`, "DeletePhoneNumber"],
  ["GET", `${PN}/${PNID}`, "GetPhoneNumber"],
  ["POST", `${PN}/${PNID}`, "UpdatePhoneNumber"],
  ["DELETE", `${VC}/${VCID}/proxy-sessions/${PSID}`, "DeleteProxySession"],
  ["GET", `${VC}/${VCID}/proxy-sessions/${PSID}`, "GetProxySession"],
  ["POST", `${VC}/${VCID}/proxy-sessions/${PSID}`, "UpdateProxySession"],
  ["DELETE", `${SMA}/${SMAID}`, "DeleteSipMediaApplication"],
  ["GET", `${SMA}/${SMAID}`, "GetSipMediaApplication"],
  ["PUT", `${SMA}/${SMAID}`, "UpdateSipMediaApplication"],
  ["DELETE", `${SR}/${SRID}`, "DeleteSipRule"],
  ["GET", `${SR}/${SRID}`, "GetSipRule"],
  ["PUT", `${SR}/${SRID}`, "UpdateSipRule"],
  ["DELETE", `${VC}/${VCID}`, "DeleteVoiceConnector"],
  ["GET", `${VC}/${VCID}`, "GetVoiceConnector"],
  ["PUT", `${VC}/${VCID}`, "UpdateVoiceConnector"],
  ["DELETE", `${VC}/${VCID}/emergency-calling-configuration`, "DeleteVoiceConnectorEmergencyCallingConfiguration"],
  ["GET", `${VC}/${VCID}/emergency-calling-configuration`, "GetVoiceConnectorEmergencyCallingConfiguration"],
  ["PUT", `${VC}/${VCID}/emergency-calling-configuration`, "PutVoiceConnectorEmergencyCallingConfiguration"],
  ["DELETE", `${VCG}/${VCGID}`, "DeleteVoiceConnectorGroup"],
  ["GET", `${VCG}/${VCGID}`, "GetVoiceConnectorGroup"],
  ["PUT", `${VCG}/${VCGID}`, "UpdateVoiceConnectorGroup"],
  ["DELETE", `${VC}/${VCID}/origination`, "DeleteVoiceConnectorOrigination"],
  ["GET", `${VC}/${VCID}/origination`, "GetVoiceConnectorOrigination"],
  ["PUT", `${VC}/${VCID}/origination`, "PutVoiceConnectorOrigination"],
  ["DELETE", `${VC}/${VCID}/programmable-numbers/proxy`, "DeleteVoiceConnectorProxy"],
  ["GET", `${VC}/${VCID}/programmable-numbers/proxy`, "GetVoiceConnectorProxy"],
  ["PUT", `${VC}/${VCID}/programmable-numbers/proxy`, "PutVoiceConnectorProxy"],
  ["DELETE", `${VC}/${VCID}/streaming-configuration`, "DeleteVoiceConnectorStreamingConfiguration"],
  ["GET", `${VC}/${VCID}/streaming-configuration`, "GetVoiceConnectorStreamingConfiguration"],
  ["PUT", `${VC}/${VCID}/streaming-configuration`, "PutVoiceConnectorStreamingConfiguration"],
  ["DELETE", `${VC}/${VCID}/termination`, "DeleteVoiceConnectorTermination"],
  ["GET", `${VC}/${VCID}/termination`, "GetVoiceConnectorTermination"],
  ["PUT", `${VC}/${VCID}/termination`, "PutVoiceConnectorTermination"],
  ["POST", `${CREDS}#operation=delete`, "DeleteVoiceConnectorTerminationCredentials"],
  ["DELETE", `${VP}/${VPID}`, "DeleteVoiceProfile"],
  ["GET", `${VP}/${VPID}`, "GetVoiceProfile"],
  ["PUT", `${VP}/${VPID}`, "UpdateVoiceProfile"],
  ["DELETE", `${VPD}/${VPDID}`, "DeleteVoiceProfileDomain"],
  ["GET", `${VPD}/${VPDID}`, "GetVoiceProfileDomain"],
  ["PUT", `${VPD}/${VPDID}`, "UpdateVoiceProfileDomain"],
  ["POST", `${VC}/${VCID}#operation=disassociate-phone-numbers`, "DisassociatePhoneNumbersFromVoiceConnector"],
  ["POST", `${VCG}/${VCGID}#operation=disassociate-phone-numbers`, "DisassociatePhoneNumbersFromVoiceConnectorGroup"],
  ["GET", "/settings", "GetGlobalSettings"],
  ["PUT", "/settings", "UpdateGlobalSettings"],
  ["GET", `${PNO}/{phoneNumberOrderId}`, "GetPhoneNumberOrder"],
  ["GET", "/settings/phone-number", "GetPhoneNumberSettings"],
  ["PUT", "/settings/phone-number", "UpdatePhoneNumberSettings"],
  ["GET", `${SMA}/${SMAID}/alexa-skill-configuration`, "GetSipMediaApplicationAlexaSkillConfiguration"],
  ["PUT", `${SMA}/${SMAID}/alexa-skill-configuration`, "PutSipMediaApplicationAlexaSkillConfiguration"],
  ["GET", `${SMA}/${SMAID}/logging-configuration`, "GetSipMediaApplicationLoggingConfiguration"],
  ["PUT", `${SMA}/${SMAID}/logging-configuration`, "PutSipMediaApplicationLoggingConfiguration"],
  ["GET", `${VC}/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}`, "GetSpeakerSearchTask"],
  ["GET", `${VC}/${VCID}/logging-configuration`, "GetVoiceConnectorLoggingConfiguration"],
  ["PUT", `${VC}/${VCID}/logging-configuration`, "PutVoiceConnectorLoggingConfiguration"],
  ["GET", `${VC}/${VCID}/termination/health`, "GetVoiceConnectorTerminationHealth"],
  [
    "GET",
    `${VC}/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}#isCaller`,
    "GetVoiceToneAnalysisTask",
  ],
  ["GET", "/voice-connector-regions", "ListAvailableVoiceConnectorRegions"],
  ["GET", PN, "ListPhoneNumbers"],
  ["GET", "/phone-number-countries#product-type", "ListSupportedPhoneNumberCountries"],
  ["GET", `${TAGS}#arn`, "ListTagsForResource"],
  ["GET", CREDS, "ListVoiceConnectorTerminationCredentials"],
  ["GET", `${VP}#voice-profile-domain-id`, "ListVoiceProfiles"],
  ["POST", `${CREDS}#operation=put`, "PutVoiceConnectorTerminationCredentials"],
  ["POST", `${PN}/${PNID}#operation=restore`, "RestorePhoneNumber"],
  ["GET", "/search#type=phone-numbers", "SearchAvailablePhoneNumbers"],
  ["POST", `${VC}/{VoiceConnectorId}/speaker-search-tasks`, "StartSpeakerSearchTask"],
  ["POST", `${VC}/{VoiceConnectorId}/voice-tone-analysis-tasks`, "StartVoiceToneAnalysisTask"],
  [
    "POST",
    `${VC}/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}#operation=stop`,
    "StopSpeakerSearchTask",
  ],
  [
    "POST",
    `${VC}/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}#operation=stop`,
    "StopVoiceToneAnalysisTask",
  ],
  ["POST", `${TAGS}#operation=tag-resource`, "TagResource"],
  ["POST", `${TAGS}#operation=untag-resource`, "UntagResource"],
  ["POST", `${SMA}/${SMAID}/calls/{transactionId}`, "UpdateSipMediaApplicationCall"],
  ["POST", "/emergency-calling/address", "ValidateE911Address"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A tag object containing a key-value pair. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** The phone number product type. */
export type PhoneNumberProductType = "VoiceConnector" | "SipMediaApplicationDialIn";

/** The proxy session capability. */
export type Capability = "Voice" | "SMS";

/** The status of a proxy session. */
export type ProxySessionStatus = "Open" | "InProgress" | "Closed";

/** The AWS Regions in which a Voice Connector can be created. */
export type VoiceConnectorAwsRegion =
  | "us-east-1"
  | "us-west-2"
  | "ca-central-1"
  | "eu-central-1"
  | "eu-west-1"
  | "eu-west-2"
  | "ap-northeast-2"
  | "ap-northeast-1"
  | "ap-southeast-1"
  | "ap-southeast-2";

/** A phone number error. */
export interface PhoneNumberError {
  readonly PhoneNumberId?: string;
  readonly ErrorCode?: string;
  readonly ErrorMessage?: string;
}

/** The details of a phone number. */
export interface PhoneNumber {
  readonly PhoneNumberId?: string;
  readonly E164PhoneNumber?: string;
  readonly Country?: string;
  readonly Type?: string;
  readonly ProductType?: PhoneNumberProductType;
  readonly Status?: string;
  readonly Capabilities?: {
    readonly InboundCall?: boolean;
    readonly OutboundCall?: boolean;
    readonly InboundSMS?: boolean;
    readonly OutboundSMS?: boolean;
    readonly InboundMMS?: boolean;
    readonly InboundVoice?: boolean;
  };
  readonly Associations?: readonly {
    readonly Value?: string;
    readonly Name?: string;
    readonly AssociatedTimestamp?: string;
  }[];
  readonly CallingName?: string;
  readonly CallingNameStatus?: "Unassigned" | "UpdateInProgress" | "UpdateSucceeded" | "UpdateFailed";
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly DeletionTimestamp?: string;
}

/** The details of a phone number order. */
export interface PhoneNumberOrder {
  readonly PhoneNumberOrderId?: string;
  readonly ProductType?: PhoneNumberProductType;
  readonly Status?: string;
  readonly OrderedPhoneNumbers?: readonly {
    readonly E164PhoneNumber?: string;
    readonly Status?: string;
  }[];
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
}

/** A Voice Connector. */
export interface VoiceConnector {
  readonly VoiceConnectorId?: string;
  readonly AwsRegion?: VoiceConnectorAwsRegion;
  readonly Name?: string;
  readonly OutboundHostName?: string;
  readonly RequireEncryption?: boolean;
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly VoiceConnectorArn?: string;
}

/** A Voice Connector group item. */
export interface VoiceConnectorItem {
  readonly VoiceConnectorId: string;
  readonly Priority: number;
}

/** A Voice Connector group. */
export interface VoiceConnectorGroup {
  readonly VoiceConnectorGroupId?: string;
  readonly Name?: string;
  readonly VoiceConnectorItems?: readonly VoiceConnectorItem[];
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly VoiceConnectorGroupArn?: string;
}

/** A SIP media application endpoint. */
export interface SipMediaApplicationEndpoint {
  readonly LambdaArn?: string;
}

/** A SIP media application. */
export interface SipMediaApplication {
  readonly SipMediaApplicationId?: string;
  readonly AwsRegion?: string;
  readonly Name?: string;
  readonly Endpoints?: readonly SipMediaApplicationEndpoint[];
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly SipMediaApplicationArn?: string;
}

/** A SIP media application call. */
export interface SipMediaApplicationCall {
  readonly TransactionId?: string;
}

/** A target SIP media application of a SIP rule. */
export interface SipRuleTargetApplication {
  readonly SipMediaApplicationId?: string;
  readonly Priority?: number;
  readonly AwsRegion?: string;
}

/** A SIP rule. */
export interface SipRule {
  readonly SipRuleId?: string;
  readonly Name?: string;
  readonly Disabled?: boolean;
  readonly TriggerType?: "ToPhoneNumber" | "RequestUriHostname";
  readonly TriggerValue?: string;
  readonly TargetApplications?: readonly SipRuleTargetApplication[];
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
}

/** A proxy session participant. */
export interface Participant {
  readonly PhoneNumber?: string;
  readonly ProxyPhoneNumber?: string;
}

/** The participants of a proxy session. */
export interface Participants {
  readonly PhoneNumber?: string;
  readonly ProxyPhoneNumber?: string;
}

/** The country and area code for a proxy phone number. */
export interface GeoMatchParams {
  readonly Country: string;
  readonly AreaCode: string;
}

/** A proxy session. */
export interface ProxySession {
  readonly VoiceConnectorId?: string;
  readonly ProxySessionId?: string;
  readonly Name?: string;
  readonly Status?: ProxySessionStatus;
  readonly ExpiryMinutes?: number;
  readonly Capabilities?: readonly Capability[];
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly EndedTimestamp?: string;
  readonly Participants?: readonly Participant[];
  readonly NumberSelectionBehavior?: "PreferSticky" | "AvoidSticky";
  readonly GeoMatchLevel?: "Country" | "AreaCode";
  readonly GeoMatchParams?: GeoMatchParams;
}

/** A voice profile. */
export interface VoiceProfile {
  readonly VoiceProfileId?: string;
  readonly VoiceProfileArn?: string;
  readonly VoiceProfileDomainId?: string;
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly ExpirationTimestamp?: string;
}

/** A summary of a voice profile. */
export interface VoiceProfileSummary {
  readonly VoiceProfileId?: string;
  readonly VoiceProfileArn?: string;
  readonly VoiceProfileDomainId?: string;
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly ExpirationTimestamp?: string;
}

/** Server-side encryption configuration for a voice profile domain. */
export interface ServerSideEncryptionConfiguration {
  readonly KmsKeyArn?: string;
}

/** A voice profile domain. */
export interface VoiceProfileDomain {
  readonly VoiceProfileDomainId?: string;
  readonly VoiceProfileDomainArn?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly ServerSideEncryptionConfiguration?: ServerSideEncryptionConfiguration;
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
}

/** A summary of a voice profile domain. */
export interface VoiceProfileDomainSummary {
  readonly VoiceProfileDomainId?: string;
  readonly VoiceProfileDomainArn?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
}

/** A speaker search task. */
export interface SpeakerSearchTask {
  readonly SpeakerSearchTaskId?: string;
  readonly SpeakerSearchTaskStatus?: string;
  readonly CallDetails?: {
    readonly VoiceConnectorId?: string;
    readonly TransactionId?: string;
    readonly IsCaller?: boolean;
  };
  readonly SpeakerSearchDetails?: {
    readonly Results?: readonly {
      readonly VoiceProfileId?: string;
      readonly ConfidenceScore?: number;
    }[];
    readonly VoiceprintGenerationStatus?: string;
  };
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly StartedTimestamp?: string;
  readonly StatusMessage?: string;
}

/** A voice tone analysis task. */
export interface VoiceToneAnalysisTask {
  readonly VoiceToneAnalysisTaskId?: string;
  readonly VoiceToneAnalysisTaskStatus?: string;
  readonly CallDetails?: {
    readonly VoiceConnectorId?: string;
    readonly TransactionId?: string;
    readonly IsCaller?: boolean;
  };
  readonly CreatedTimestamp?: string;
  readonly UpdatedTimestamp?: string;
  readonly StartedTimestamp?: string;
  readonly StatusMessage?: string;
}

/** The termination health of a Voice Connector. */
export interface TerminationHealth {
  readonly Timestamp?: string;
  readonly Source?: string;
}

/** Query parameters shared by every paginated operation. */
export interface PaginationQuery {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** Constructor options for {@link ChimeVoiceClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Chime SDK Voice endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** Refreshes the access token; concurrent calls are coalesced. */
  readonly refreshToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses; message and body are redacted. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactText(message));
    this.name = "ApiError";
    this.status = status;
    this.body = redactValue(body);
  }
}

const RETRY = [429, 500, 502, 503, 504];

/** Fill `{placeholder}` slots of a path template with validated values, in order. */
function fill(template: string, values: readonly (string | undefined)[]): string {
  let n = 0;
  const path = template.replace(/\{([^}]+)\}/g, (_m: string, key: string) => {
    const value = values[n++];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return assertSafeSegment(key, value);
  });
  return assertSafePath(path.split("#")[0] ?? path);
}

function readBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function page(query: PaginationQuery): Record<string, QueryValue> {
  return {
    "max-results": query.maxResults,
    "next-token": query.nextToken,
    MaxResults: query.MaxResults,
    NextToken: query.NextToken,
  };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Internal request arguments (`p` path params, `q` query, `b` body). */
interface CallArgs {
  readonly p?: readonly (string | undefined)[];
  readonly q?: Readonly<Record<string, QueryValue>>;
  readonly b?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Amazon Chime SDK Voice API.
 *
 * @example
 * const client = new ChimeVoiceClient({ region: "eu-west-1" });
 * const { VoiceConnector } = await client.createVoiceConnector({
 *   Name: "my-connector",
 *   RequireEncryption: true,
 * });
 */
export class ChimeVoiceClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private readonly refreshes = new SingleFlight<string>();

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? "us-east-1";
    this.baseUrl = options.baseUrl ?? `https://voice-chime.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshToken = options.refreshToken;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths may carry a `#parameter` URI-template marker; it is dropped
   * from the request target because the parameter travels in the query string.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const raw = assertSafePath(path.split("#")[0] ?? path);
    const url = new URL(`${base}${raw.startsWith("/") ? raw : `/${raw}`}`);
    const basePath = origin.pathname.replace(/\/$/, "");
    if (url.origin !== origin.origin || !url.pathname.startsWith(basePath)) {
      throw new Error("SSRF blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (/[\r\n\u0000]/.test(text)) {
          throw new Error("Invalid query parameter");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Render a path template such as `/voice-connectors/{voiceConnectorId}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_m: string, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return assertSafeSegment(key, value);
    });
  }

  /** Refresh the access token once, sharing the result with concurrent callers. */
  refreshAccessToken(): Promise<string> {
    const refresh = this.refreshToken;
    if (refresh === undefined) {
      return Promise.reject(new Error("No token refresh handler configured"));
    }
    return this.refreshes.run(refresh);
  }

  /** `POST /voice-connectors/{voiceConnectorId}?operation=associate-phone-numbers`. */
  associatePhoneNumbersWithVoiceConnector(
    i: {
      readonly voiceConnectorId: string;
      readonly E164PhoneNumbers: readonly string[];
      readonly ForceAssociate?: boolean;
    },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberErrors?: readonly PhoneNumberError[] }> {
    return this.send("POST", `${VC}/${VCID}`, {
      p: [i.voiceConnectorId],
      q: { operation: "associate-phone-numbers" },
      b: { E164PhoneNumbers: i.E164PhoneNumbers, ForceAssociate: i.ForceAssociate },
      ...o,
    });
  }

  /** `POST /voice-connector-groups/{voiceConnectorGroupId}?operation=associate-phone-numbers`. */
  associatePhoneNumbersWithVoiceConnectorGroup(
    i: {
      readonly voiceConnectorGroupId: string;
      readonly E164PhoneNumbers: readonly string[];
      readonly ForceAssociate?: boolean;
    },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberErrors?: readonly PhoneNumberError[] }> {
    return this.send("POST", `${VCG}/${VCGID}`, {
      p: [i.voiceConnectorGroupId],
      q: { operation: "associate-phone-numbers" },
      b: { E164PhoneNumbers: i.E164PhoneNumbers, ForceAssociate: i.ForceAssociate },
      ...o,
    });
  }

  /** `POST /phone-numbers?operation=batch-delete`. */
  batchDeletePhoneNumber(
    i: { readonly PhoneNumberIds: readonly string[] },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberErrors?: readonly PhoneNumberError[] }> {
    return this.send("POST", PN, { q: { operation: "batch-delete" }, b: i, ...o });
  }

  /** `POST /phone-numbers?operation=batch-update`. */
  batchUpdatePhoneNumber(
    i: {
      readonly UpdatePhoneNumberRequestItems: readonly {
        readonly PhoneNumberId: string;
        readonly ProductType?: PhoneNumberProductType;
        readonly CallingName?: string;
      }[];
    },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberErrors?: readonly PhoneNumberError[] }> {
    return this.send("POST", PN, { q: { operation: "batch-update" }, b: i, ...o });
  }

  /** `POST /phone-number-orders`. */
  createPhoneNumberOrder(
    i: { readonly ProductType: PhoneNumberProductType; readonly E164PhoneNumbers: readonly string[] },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberOrder?: PhoneNumberOrder }> {
    return this.send("POST", PNO, { b: i, ...o });
  }

  /** `GET /phone-number-orders`. */
  listPhoneNumberOrders(
    i: PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberOrders?: readonly PhoneNumberOrder[]; readonly NextToken?: string }> {
    return this.send("GET", PNO, { q: page(i), ...o });
  }

  /** `POST /voice-connectors/{voiceConnectorId}/proxy-sessions`. */
  createProxySession(
    i: {
      readonly voiceConnectorId: string;
      readonly ParticipantPhoneNumbers: readonly string[];
      readonly Capabilities: readonly Capability[];
      readonly Name?: string;
      readonly ExpiryMinutes?: number;
      readonly NumberSelectionBehavior?: "PreferSticky" | "AvoidSticky";
      readonly GeoMatchLevel?: "Country" | "AreaCode";
      readonly GeoMatchParams?: GeoMatchParams;
    },
    o?: RequestOptions
  ): Promise<{ readonly ProxySession?: ProxySession }> {
    const { voiceConnectorId, ...body } = i;
    return this.send("POST", `${VC}/${VCID}/proxy-sessions`, { p: [voiceConnectorId], b: body, ...o });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/proxy-sessions`. */
  listProxySessions(
    i: { readonly voiceConnectorId: string; readonly status?: ProxySessionStatus } & PaginationQuery,
    o?: RequestOptions
  ): Promise<{ readonly ProxySessions?: readonly ProxySession[]; readonly NextToken?: string }> {
    return this.send("GET", `${VC}/${VCID}/proxy-sessions`, {
      p: [i.voiceConnectorId],
      q: { status: i.status, ...page(i) },
      ...o,
    });
  }

  /** `POST /sip-media-applications`. */
  createSipMediaApplication(
    i: {
      readonly AwsRegion: string;
      readonly Name: string;
      readonly Endpoints: readonly SipMediaApplicationEndpoint[];
      readonly Tags?: readonly Tag[];
    },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplication?: SipMediaApplication }> {
    return this.send("POST", SMA, { b: i, ...o });
  }

  /** `GET /sip-media-applications`. */
  listSipMediaApplications(
    i: PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplications?: readonly SipMediaApplication[]; readonly NextToken?: string }> {
    return this.send("GET", SMA, { q: page(i), ...o });
  }

  /** `POST /sip-media-applications/{sipMediaApplicationId}/calls`. */
  createSipMediaApplicationCall(
    i: {
      readonly sipMediaApplicationId: string;
      readonly FromPhoneNumber: string;
      readonly ToPhoneNumber: string;
      readonly SipHeaders?: Readonly<Record<string, string>>;
      readonly ArgumentsMap?: Readonly<Record<string, string>>;
    },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplicationCall?: SipMediaApplicationCall }> {
    const { sipMediaApplicationId, ...body } = i;
    return this.send("POST", `${SMA}/${SMAID}/calls`, { p: [sipMediaApplicationId], b: body, ...o });
  }

  /** `POST /sip-rules`. */
  createSipRule(
    i: {
      readonly Name: string;
      readonly TriggerType: "ToPhoneNumber" | "RequestUriHostname";
      readonly TriggerValue: string;
      readonly Disabled?: boolean;
      readonly TargetApplications?: readonly SipRuleTargetApplication[];
    },
    o?: RequestOptions
  ): Promise<{ readonly SipRule?: SipRule }> {
    return this.send("POST", SR, { b: i, ...o });
  }

  /** `GET /sip-rules`. */
  listSipRules(
    i: { readonly sipMediaApplication?: string } & PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{ readonly SipRules?: readonly SipRule[]; readonly NextToken?: string }> {
    return this.send("GET", SR, { q: { "sip-media-application": i.sipMediaApplication, ...page(i) }, ...o });
  }

  /** `POST /voice-connectors`. */
  createVoiceConnector(
    i: {
      readonly Name: string;
      readonly RequireEncryption: boolean;
      readonly AwsRegion?: VoiceConnectorAwsRegion;
      readonly Tags?: readonly Tag[];
    },
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnector?: VoiceConnector }> {
    return this.send("POST", VC, { b: i, ...o });
  }

  /** `GET /voice-connectors`. */
  listVoiceConnectors(
    i: PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnectors?: readonly VoiceConnector[]; readonly NextToken?: string }> {
    return this.send("GET", VC, { q: page(i), ...o });
  }

  /** `POST /voice-connector-groups`. */
  createVoiceConnectorGroup(
    i: { readonly Name: string; readonly VoiceConnectorItems?: readonly VoiceConnectorItem[] },
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnectorGroup?: VoiceConnectorGroup }> {
    return this.send("POST", VCG, { b: i, ...o });
  }

  /** `GET /voice-connector-groups`. */
  listVoiceConnectorGroups(
    i: PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnectorGroups?: readonly VoiceConnectorGroup[]; readonly NextToken?: string }> {
    return this.send("GET", VCG, { q: page(i), ...o });
  }

  /** `POST /voice-profiles`. */
  createVoiceProfile(
    i: { readonly SpeakerSearchTaskId: string },
    o?: RequestOptions
  ): Promise<{ readonly VoiceProfile?: VoiceProfile }> {
    return this.send("POST", VP, { b: i, ...o });
  }

  /** `POST /voice-profile-domains`. */
  createVoiceProfileDomain(
    i: {
      readonly Name: string;
      readonly ServerSideEncryptionConfiguration: ServerSideEncryptionConfiguration;
      readonly Description?: string;
      readonly ClientRequestToken?: string;
      readonly Tags?: readonly Tag[];
    },
    o?: RequestOptions
  ): Promise<{ readonly VoiceProfileDomain?: VoiceProfileDomain }> {
    return this.send("POST", VPD, { b: i, ...o });
  }

  /** `GET /voice-profile-domains`. */
  listVoiceProfileDomains(
    i: PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{
    readonly VoiceProfileDomains?: readonly VoiceProfileDomainSummary[];
    readonly NextToken?: string;
  }> {
    return this.send("GET", VPD, { q: page(i), ...o });
  }

  /** `DELETE /phone-numbers/{phoneNumberId}`. */
  async deletePhoneNumber(i: { readonly phoneNumberId: string }, o?: RequestOptions): Promise<void> {
    await this.send("DELETE", `${PN}/${PNID}`, { p: [i.phoneNumberId], ...o });
  }

  /** `GET /phone-numbers/{phoneNumberId}`. */
  getPhoneNumber(
    i: { readonly phoneNumberId: string },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumber?: PhoneNumber }> {
    return this.send("GET", `${PN}/${PNID}`, { p: [i.phoneNumberId], ...o });
  }

  /** `POST /phone-numbers/{phoneNumberId}`. */
  updatePhoneNumber(
    i: {
      readonly phoneNumberId: string;
      readonly ProductType?: PhoneNumberProductType;
      readonly CallingName?: string;
    },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumber?: PhoneNumber }> {
    const { phoneNumberId, ...body } = i;
    return this.send("POST", `${PN}/${PNID}`, { p: [phoneNumberId], b: body, ...o });
  }

  /** `DELETE /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}`. */
  async deleteProxySession(
    i: { readonly voiceConnectorId: string; readonly proxySessionId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${VC}/${VCID}/proxy-sessions/${PSID}`, {
      p: [i.voiceConnectorId, i.proxySessionId],
      ...o,
    });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}`. */
  getProxySession(
    i: { readonly voiceConnectorId: string; readonly proxySessionId: string },
    o?: RequestOptions
  ): Promise<{ readonly ProxySession?: ProxySession }> {
    return this.send("GET", `${VC}/${VCID}/proxy-sessions/${PSID}`, {
      p: [i.voiceConnectorId, i.proxySessionId],
      ...o,
    });
  }

  /** `POST /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}`. */
  updateProxySession(
    i: {
      readonly voiceConnectorId: string;
      readonly proxySessionId: string;
      readonly Capabilities: readonly Capability[];
      readonly ExpiryMinutes?: number;
    },
    o?: RequestOptions
  ): Promise<{ readonly ProxySession?: ProxySession }> {
    return this.send("POST", `${VC}/${VCID}/proxy-sessions/${PSID}`, {
      p: [i.voiceConnectorId, i.proxySessionId],
      b: { Capabilities: i.Capabilities, ExpiryMinutes: i.ExpiryMinutes },
      ...o,
    });
  }

  /** `DELETE /sip-media-applications/{sipMediaApplicationId}`. */
  async deleteSipMediaApplication(
    i: { readonly sipMediaApplicationId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${SMA}/${SMAID}`, { p: [i.sipMediaApplicationId], ...o });
  }

  /** `GET /sip-media-applications/{sipMediaApplicationId}`. */
  getSipMediaApplication(
    i: { readonly sipMediaApplicationId: string },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplication?: SipMediaApplication }> {
    return this.send("GET", `${SMA}/${SMAID}`, { p: [i.sipMediaApplicationId], ...o });
  }

  /** `PUT /sip-media-applications/{sipMediaApplicationId}`. */
  updateSipMediaApplication(
    i: {
      readonly sipMediaApplicationId: string;
      readonly Name?: string;
      readonly Endpoints?: readonly SipMediaApplicationEndpoint[];
    },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplication?: SipMediaApplication }> {
    return this.send("PUT", `${SMA}/${SMAID}`, {
      p: [i.sipMediaApplicationId],
      b: { Name: i.Name, Endpoints: i.Endpoints },
      ...o,
    });
  }

  /** `DELETE /sip-rules/{sipRuleId}`. */
  async deleteSipRule(i: { readonly sipRuleId: string }, o?: RequestOptions): Promise<void> {
    await this.send("DELETE", `${SR}/${SRID}`, { p: [i.sipRuleId], ...o });
  }

  /** `GET /sip-rules/{sipRuleId}`. */
  getSipRule(i: { readonly sipRuleId: string }, o?: RequestOptions): Promise<{ readonly SipRule?: SipRule }> {
    return this.send("GET", `${SR}/${SRID}`, { p: [i.sipRuleId], ...o });
  }

  /** `PUT /sip-rules/{sipRuleId}`. */
  updateSipRule(
    i: {
      readonly sipRuleId: string;
      readonly Name: string;
      readonly Disabled?: boolean;
      readonly TargetApplications?: readonly SipRuleTargetApplication[];
    },
    o?: RequestOptions
  ): Promise<{ readonly SipRule?: SipRule }> {
    return this.send("PUT", `${SR}/${SRID}`, {
      p: [i.sipRuleId],
      b: { Name: i.Name, Disabled: i.Disabled, TargetApplications: i.TargetApplications },
      ...o,
    });
  }

  /** `DELETE /voice-connectors/{voiceConnectorId}`. */
  async deleteVoiceConnector(i: { readonly voiceConnectorId: string }, o?: RequestOptions): Promise<void> {
    await this.send("DELETE", `${VC}/${VCID}`, { p: [i.voiceConnectorId], ...o });
  }

  /** `GET /voice-connectors/{voiceConnectorId}`. */
  getVoiceConnector(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnector?: VoiceConnector }> {
    return this.send("GET", `${VC}/${VCID}`, { p: [i.voiceConnectorId], ...o });
  }

  /** `PUT /voice-connectors/{voiceConnectorId}`. */
  updateVoiceConnector(
    i: { readonly voiceConnectorId: string; readonly Name: string; readonly RequireEncryption: boolean },
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnector?: VoiceConnector }> {
    return this.send("PUT", `${VC}/${VCID}`, {
      p: [i.voiceConnectorId],
      b: { Name: i.Name, RequireEncryption: i.RequireEncryption },
      ...o,
    });
  }

  /** `DELETE /voice-connectors/{voiceConnectorId}/emergency-calling-configuration`. */
  async deleteVoiceConnectorEmergencyCallingConfiguration(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${VC}/${VCID}/emergency-calling-configuration`, {
      p: [i.voiceConnectorId],
      ...o,
    });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/emergency-calling-configuration`. */
  getVoiceConnectorEmergencyCallingConfiguration(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly EmergencyCallingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${VC}/${VCID}/emergency-calling-configuration`, {
      p: [i.voiceConnectorId],
      ...o,
    });
  }

  /** `PUT /voice-connectors/{voiceConnectorId}/emergency-calling-configuration`. */
  putVoiceConnectorEmergencyCallingConfiguration(
    i: {
      readonly voiceConnectorId: string;
      readonly EmergencyCallingConfiguration: Readonly<Record<string, unknown>>;
    },
    o?: RequestOptions
  ): Promise<{ readonly EmergencyCallingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${VC}/${VCID}/emergency-calling-configuration`, {
      p: [i.voiceConnectorId],
      b: { EmergencyCallingConfiguration: i.EmergencyCallingConfiguration },
      ...o,
    });
  }

  /** `DELETE /voice-connector-groups/{voiceConnectorGroupId}`. */
  async deleteVoiceConnectorGroup(
    i: { readonly voiceConnectorGroupId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${VCG}/${VCGID}`, { p: [i.voiceConnectorGroupId], ...o });
  }

  /** `GET /voice-connector-groups/{voiceConnectorGroupId}`. */
  getVoiceConnectorGroup(
    i: { readonly voiceConnectorGroupId: string },
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnectorGroup?: VoiceConnectorGroup }> {
    return this.send("GET", `${VCG}/${VCGID}`, { p: [i.voiceConnectorGroupId], ...o });
  }

  /** `PUT /voice-connector-groups/{voiceConnectorGroupId}`. */
  updateVoiceConnectorGroup(
    i: {
      readonly voiceConnectorGroupId: string;
      readonly Name: string;
      readonly VoiceConnectorItems: readonly VoiceConnectorItem[];
    },
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnectorGroup?: VoiceConnectorGroup }> {
    return this.send("PUT", `${VCG}/${VCGID}`, {
      p: [i.voiceConnectorGroupId],
      b: { Name: i.Name, VoiceConnectorItems: i.VoiceConnectorItems },
      ...o,
    });
  }

  /** `DELETE /voice-connectors/{voiceConnectorId}/origination`. */
  async deleteVoiceConnectorOrigination(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${VC}/${VCID}/origination`, { p: [i.voiceConnectorId], ...o });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/origination`. */
  getVoiceConnectorOrigination(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly Origination?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${VC}/${VCID}/origination`, { p: [i.voiceConnectorId], ...o });
  }

  /** `PUT /voice-connectors/{voiceConnectorId}/origination`. */
  putVoiceConnectorOrigination(
    i: { readonly voiceConnectorId: string; readonly Origination: Readonly<Record<string, unknown>> },
    o?: RequestOptions
  ): Promise<{ readonly Origination?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${VC}/${VCID}/origination`, {
      p: [i.voiceConnectorId],
      b: { Origination: i.Origination },
      ...o,
    });
  }

  /** `DELETE /voice-connectors/{voiceConnectorId}/programmable-numbers/proxy`. */
  async deleteVoiceConnectorProxy(i: { readonly voiceConnectorId: string }, o?: RequestOptions): Promise<void> {
    await this.send("DELETE", `${VC}/${VCID}/programmable-numbers/proxy`, { p: [i.voiceConnectorId], ...o });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/programmable-numbers/proxy`. */
  getVoiceConnectorProxy(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly Proxy?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${VC}/${VCID}/programmable-numbers/proxy`, { p: [i.voiceConnectorId], ...o });
  }

  /** `PUT /voice-connectors/{voiceConnectorId}/programmable-numbers/proxy`. */
  putVoiceConnectorProxy(
    i: {
      readonly voiceConnectorId: string;
      readonly DefaultSessionExpiryMinutes: number;
      readonly PhoneNumberPoolCountries: readonly string[];
      readonly FallBackPhoneNumber?: string;
      readonly Disabled?: boolean;
    },
    o?: RequestOptions
  ): Promise<{ readonly Proxy?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${VC}/${VCID}/programmable-numbers/proxy`, {
      p: [i.voiceConnectorId],
      b: {
        DefaultSessionExpiryMinutes: i.DefaultSessionExpiryMinutes,
        PhoneNumberPoolCountries: i.PhoneNumberPoolCountries,
        FallBackPhoneNumber: i.FallBackPhoneNumber,
        Disabled: i.Disabled,
      },
      ...o,
    });
  }

  /** `DELETE /voice-connectors/{voiceConnectorId}/streaming-configuration`. */
  async deleteVoiceConnectorStreamingConfiguration(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${VC}/${VCID}/streaming-configuration`, { p: [i.voiceConnectorId], ...o });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/streaming-configuration`. */
  getVoiceConnectorStreamingConfiguration(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly StreamingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${VC}/${VCID}/streaming-configuration`, { p: [i.voiceConnectorId], ...o });
  }

  /** `PUT /voice-connectors/{voiceConnectorId}/streaming-configuration`. */
  putVoiceConnectorStreamingConfiguration(
    i: {
      readonly voiceConnectorId: string;
      readonly StreamingConfiguration: Readonly<Record<string, unknown>>;
    },
    o?: RequestOptions
  ): Promise<{ readonly StreamingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${VC}/${VCID}/streaming-configuration`, {
      p: [i.voiceConnectorId],
      b: { StreamingConfiguration: i.StreamingConfiguration },
      ...o,
    });
  }

  /** `DELETE /voice-connectors/{voiceConnectorId}/termination`. */
  async deleteVoiceConnectorTermination(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${VC}/${VCID}/termination`, { p: [i.voiceConnectorId], ...o });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/termination`. */
  getVoiceConnectorTermination(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly Termination?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${VC}/${VCID}/termination`, { p: [i.voiceConnectorId], ...o });
  }

  /** `PUT /voice-connectors/{voiceConnectorId}/termination`. */
  putVoiceConnectorTermination(
    i: { readonly voiceConnectorId: string; readonly Termination: Readonly<Record<string, unknown>> },
    o?: RequestOptions
  ): Promise<{ readonly Termination?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${VC}/${VCID}/termination`, {
      p: [i.voiceConnectorId],
      b: { Termination: i.Termination },
      ...o,
    });
  }

  /** `POST /voice-connectors/{voiceConnectorId}/termination/credentials?operation=delete`. */
  async deleteVoiceConnectorTerminationCredentials(
    i: { readonly voiceConnectorId: string; readonly Usernames: readonly string[] },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("POST", CREDS, {
      p: [i.voiceConnectorId],
      q: { operation: "delete" },
      b: { Usernames: i.Usernames },
      ...o,
    });
  }

  /** `DELETE /voice-profiles/{VoiceProfileId}`. */
  async deleteVoiceProfile(i: { readonly VoiceProfileId: string }, o?: RequestOptions): Promise<void> {
    await this.send("DELETE", `${VP}/${VPID}`, { p: [i.VoiceProfileId], ...o });
  }

  /** `GET /voice-profiles/{VoiceProfileId}`. */
  getVoiceProfile(
    i: { readonly VoiceProfileId: string },
    o?: RequestOptions
  ): Promise<{ readonly VoiceProfile?: VoiceProfile }> {
    return this.send("GET", `${VP}/${VPID}`, { p: [i.VoiceProfileId], ...o });
  }

  /** `PUT /voice-profiles/{VoiceProfileId}`. */
  updateVoiceProfile(
    i: { readonly VoiceProfileId: string; readonly SpeakerSearchTaskId: string },
    o?: RequestOptions
  ): Promise<{ readonly VoiceProfile?: VoiceProfile }> {
    return this.send("PUT", `${VP}/${VPID}`, {
      p: [i.VoiceProfileId],
      b: { SpeakerSearchTaskId: i.SpeakerSearchTaskId },
      ...o,
    });
  }

  /** `DELETE /voice-profile-domains/{VoiceProfileDomainId}`. */
  async deleteVoiceProfileDomain(
    i: { readonly VoiceProfileDomainId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("DELETE", `${VPD}/${VPDID}`, { p: [i.VoiceProfileDomainId], ...o });
  }

  /** `GET /voice-profile-domains/{VoiceProfileDomainId}`. */
  getVoiceProfileDomain(
    i: { readonly VoiceProfileDomainId: string },
    o?: RequestOptions
  ): Promise<{ readonly VoiceProfileDomain?: VoiceProfileDomain }> {
    return this.send("GET", `${VPD}/${VPDID}`, { p: [i.VoiceProfileDomainId], ...o });
  }

  /** `PUT /voice-profile-domains/{VoiceProfileDomainId}`. */
  updateVoiceProfileDomain(
    i: { readonly VoiceProfileDomainId: string; readonly Name?: string; readonly Description?: string },
    o?: RequestOptions
  ): Promise<{ readonly VoiceProfileDomain?: VoiceProfileDomain }> {
    return this.send("PUT", `${VPD}/${VPDID}`, {
      p: [i.VoiceProfileDomainId],
      b: { Name: i.Name, Description: i.Description },
      ...o,
    });
  }

  /** `POST /voice-connectors/{voiceConnectorId}?operation=disassociate-phone-numbers`. */
  disassociatePhoneNumbersFromVoiceConnector(
    i: { readonly voiceConnectorId: string; readonly E164PhoneNumbers: readonly string[] },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberErrors?: readonly PhoneNumberError[] }> {
    return this.send("POST", `${VC}/${VCID}`, {
      p: [i.voiceConnectorId],
      q: { operation: "disassociate-phone-numbers" },
      b: { E164PhoneNumbers: i.E164PhoneNumbers },
      ...o,
    });
  }

  /** `POST /voice-connector-groups/{voiceConnectorGroupId}?operation=disassociate-phone-numbers`. */
  disassociatePhoneNumbersFromVoiceConnectorGroup(
    i: { readonly voiceConnectorGroupId: string; readonly E164PhoneNumbers: readonly string[] },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberErrors?: readonly PhoneNumberError[] }> {
    return this.send("POST", `${VCG}/${VCGID}`, {
      p: [i.voiceConnectorGroupId],
      q: { operation: "disassociate-phone-numbers" },
      b: { E164PhoneNumbers: i.E164PhoneNumbers },
      ...o,
    });
  }

  /** `GET /settings`. */
  getGlobalSettings(o?: RequestOptions): Promise<{ readonly VoiceConnector?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", "/settings", { ...o });
  }

  /** `PUT /settings`. */
  async updateGlobalSettings(
    i: { readonly VoiceConnector?: { readonly CdrBucket?: string } },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("PUT", "/settings", { b: i, ...o });
  }

  /** `GET /phone-number-orders/{phoneNumberOrderId}`. */
  getPhoneNumberOrder(
    i: { readonly phoneNumberOrderId: string },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberOrder?: PhoneNumberOrder }> {
    return this.send("GET", `${PNO}/{phoneNumberOrderId}`, { p: [i.phoneNumberOrderId], ...o });
  }

  /** `GET /settings/phone-number`. */
  getPhoneNumberSettings(
    o?: RequestOptions
  ): Promise<{ readonly CallingName?: string; readonly CallingNameUpdatedTimestamp?: string }> {
    return this.send("GET", "/settings/phone-number", { ...o });
  }

  /** `PUT /settings/phone-number`. */
  async updatePhoneNumberSettings(i: { readonly CallingName: string }, o?: RequestOptions): Promise<void> {
    await this.send("PUT", "/settings/phone-number", { b: i, ...o });
  }

  /** `GET /sip-media-applications/{sipMediaApplicationId}/alexa-skill-configuration`. */
  getSipMediaApplicationAlexaSkillConfiguration(
    i: { readonly sipMediaApplicationId: string },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplicationAlexaSkillConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${SMA}/${SMAID}/alexa-skill-configuration`, {
      p: [i.sipMediaApplicationId],
      ...o,
    });
  }

  /** `PUT /sip-media-applications/{sipMediaApplicationId}/alexa-skill-configuration`. */
  putSipMediaApplicationAlexaSkillConfiguration(
    i: {
      readonly sipMediaApplicationId: string;
      readonly SipMediaApplicationAlexaSkillConfiguration?: Readonly<Record<string, unknown>>;
    },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplicationAlexaSkillConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${SMA}/${SMAID}/alexa-skill-configuration`, {
      p: [i.sipMediaApplicationId],
      b: { SipMediaApplicationAlexaSkillConfiguration: i.SipMediaApplicationAlexaSkillConfiguration },
      ...o,
    });
  }

  /** `GET /sip-media-applications/{sipMediaApplicationId}/logging-configuration`. */
  getSipMediaApplicationLoggingConfiguration(
    i: { readonly sipMediaApplicationId: string },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplicationLoggingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${SMA}/${SMAID}/logging-configuration`, {
      p: [i.sipMediaApplicationId],
      ...o,
    });
  }

  /** `PUT /sip-media-applications/{sipMediaApplicationId}/logging-configuration`. */
  putSipMediaApplicationLoggingConfiguration(
    i: {
      readonly sipMediaApplicationId: string;
      readonly SipMediaApplicationLoggingConfiguration?: Readonly<Record<string, unknown>>;
    },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplicationLoggingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${SMA}/${SMAID}/logging-configuration`, {
      p: [i.sipMediaApplicationId],
      b: { SipMediaApplicationLoggingConfiguration: i.SipMediaApplicationLoggingConfiguration },
      ...o,
    });
  }

  /** `GET /voice-connectors/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}`. */
  getSpeakerSearchTask(
    i: { readonly VoiceConnectorId: string; readonly SpeakerSearchTaskId: string },
    o?: RequestOptions
  ): Promise<{ readonly SpeakerSearchTask?: SpeakerSearchTask }> {
    return this.send("GET", `${VC}/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}`, {
      p: [i.VoiceConnectorId, i.SpeakerSearchTaskId],
      ...o,
    });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/logging-configuration`. */
  getVoiceConnectorLoggingConfiguration(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly LoggingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("GET", `${VC}/${VCID}/logging-configuration`, { p: [i.voiceConnectorId], ...o });
  }

  /** `PUT /voice-connectors/{voiceConnectorId}/logging-configuration`. */
  putVoiceConnectorLoggingConfiguration(
    i: { readonly voiceConnectorId: string; readonly LoggingConfiguration: Readonly<Record<string, unknown>> },
    o?: RequestOptions
  ): Promise<{ readonly LoggingConfiguration?: Readonly<Record<string, unknown>> }> {
    return this.send("PUT", `${VC}/${VCID}/logging-configuration`, {
      p: [i.voiceConnectorId],
      b: { LoggingConfiguration: i.LoggingConfiguration },
      ...o,
    });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/termination/health`. */
  getVoiceConnectorTerminationHealth(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly TerminationHealth?: TerminationHealth }> {
    return this.send("GET", `${VC}/${VCID}/termination/health`, { p: [i.voiceConnectorId], ...o });
  }

  /** `GET /voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}?isCaller=`. */
  getVoiceToneAnalysisTask(
    i: { readonly VoiceConnectorId: string; readonly VoiceToneAnalysisTaskId: string; readonly isCaller: boolean },
    o?: RequestOptions
  ): Promise<{ readonly VoiceToneAnalysisTask?: VoiceToneAnalysisTask }> {
    return this.send("GET", `${VC}/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}`, {
      p: [i.VoiceConnectorId, i.VoiceToneAnalysisTaskId],
      q: { isCaller: i.isCaller },
      ...o,
    });
  }

  /** `GET /voice-connector-regions`. */
  listAvailableVoiceConnectorRegions(
    o?: RequestOptions
  ): Promise<{ readonly VoiceConnectorRegions?: readonly string[] }> {
    return this.send("GET", "/voice-connector-regions", { ...o });
  }

  /** `GET /phone-numbers`. */
  listPhoneNumbers(
    i: {
      readonly status?: string;
      readonly productType?: PhoneNumberProductType;
      readonly filterName?: "VoiceConnectorId" | "VoiceConnectorGroupId" | "SipRuleId";
      readonly filterValue?: string;
    } & PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumbers?: readonly PhoneNumber[]; readonly NextToken?: string }> {
    return this.send("GET", PN, {
      q: {
        status: i.status,
        "product-type": i.productType,
        "filter-name": i.filterName,
        "filter-value": i.filterValue,
        ...page(i),
      },
      ...o,
    });
  }

  /** `GET /phone-number-countries?product-type=`. */
  listSupportedPhoneNumberCountries(
    i: { readonly productType: PhoneNumberProductType },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumberCountries?: readonly { readonly CountryCode?: string; readonly SupportedProductTypes?: readonly string[] }[] }> {
    return this.send("GET", "/phone-number-countries", { q: { "product-type": i.productType }, ...o });
  }

  /** `GET /tags?arn=`. */
  listTagsForResource(
    i: { readonly arn: string },
    o?: RequestOptions
  ): Promise<{ readonly Tags?: readonly Tag[] }> {
    return this.send("GET", TAGS, { q: { arn: i.arn }, ...o });
  }

  /** `GET /voice-connectors/{voiceConnectorId}/termination/credentials`. */
  listVoiceConnectorTerminationCredentials(
    i: { readonly voiceConnectorId: string },
    o?: RequestOptions
  ): Promise<{ readonly Usernames?: readonly string[] }> {
    return this.send("GET", CREDS, { p: [i.voiceConnectorId], ...o });
  }

  /** `GET /voice-profiles?voice-profile-domain-id=`. */
  listVoiceProfiles(
    i: { readonly voiceProfileDomainId: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<{ readonly VoiceProfiles?: readonly VoiceProfileSummary[]; readonly NextToken?: string }> {
    return this.send("GET", VP, { q: { "voice-profile-domain-id": i.voiceProfileDomainId, ...page(i) }, ...o });
  }

  /** `POST /voice-connectors/{voiceConnectorId}/termination/credentials?operation=put`. */
  async putVoiceConnectorTerminationCredentials(
    i: {
      readonly voiceConnectorId: string;
      readonly Credentials?: readonly { readonly Username?: string; readonly Password?: string }[];
    },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("POST", CREDS, {
      p: [i.voiceConnectorId],
      q: { operation: "put" },
      b: { Credentials: i.Credentials },
      ...o,
    });
  }

  /** `POST /phone-numbers/{phoneNumberId}?operation=restore`. */
  restorePhoneNumber(
    i: { readonly phoneNumberId: string },
    o?: RequestOptions
  ): Promise<{ readonly PhoneNumber?: PhoneNumber }> {
    return this.send("POST", `${PN}/${PNID}`, {
      p: [i.phoneNumberId],
      q: { operation: "restore" },
      ...o,
    });
  }

  /** `GET /search?type=phone-numbers`. */
  searchAvailablePhoneNumbers(
    i: {
      readonly areaCode?: string;
      readonly city?: string;
      readonly country?: string;
      readonly state?: string;
      readonly tollFreePrefix?: string;
      readonly phoneNumberType?: "Local" | "TollFree";
    } & PaginationQuery = {},
    o?: RequestOptions
  ): Promise<{ readonly E164PhoneNumbers?: readonly string[]; readonly NextToken?: string }> {
    return this.send("GET", "/search", {
      q: {
        type: "phone-numbers",
        "area-code": i.areaCode,
        city: i.city,
        country: i.country,
        state: i.state,
        "toll-free-prefix": i.tollFreePrefix,
        "phone-number-type": i.phoneNumberType,
        ...page(i),
      },
      ...o,
    });
  }

  /** `POST /voice-connectors/{VoiceConnectorId}/speaker-search-tasks`. */
  startSpeakerSearchTask(
    i: {
      readonly VoiceConnectorId: string;
      readonly TransactionId: string;
      readonly VoiceProfileDomainId: string;
      readonly ClientRequestToken?: string;
      readonly CallLeg?: "Caller" | "Callee";
    },
    o?: RequestOptions
  ): Promise<{ readonly SpeakerSearchTask?: SpeakerSearchTask }> {
    const { VoiceConnectorId, ...body } = i;
    return this.send("POST", `${VC}/{VoiceConnectorId}/speaker-search-tasks`, {
      p: [VoiceConnectorId],
      b: body,
      ...o,
    });
  }

  /** `POST /voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks`. */
  startVoiceToneAnalysisTask(
    i: {
      readonly VoiceConnectorId: string;
      readonly TransactionId: string;
      readonly LanguageCode: "en-US";
      readonly ClientRequestToken?: string;
    },
    o?: RequestOptions
  ): Promise<{ readonly VoiceToneAnalysisTask?: VoiceToneAnalysisTask }> {
    const { VoiceConnectorId, ...body } = i;
    return this.send("POST", `${VC}/{VoiceConnectorId}/voice-tone-analysis-tasks`, {
      p: [VoiceConnectorId],
      b: body,
      ...o,
    });
  }

  /** `POST /voice-connectors/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}?operation=stop`. */
  async stopSpeakerSearchTask(
    i: { readonly VoiceConnectorId: string; readonly SpeakerSearchTaskId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("POST", `${VC}/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}`, {
      p: [i.VoiceConnectorId, i.SpeakerSearchTaskId],
      q: { operation: "stop" },
      ...o,
    });
  }

  /** `POST /voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}?operation=stop`. */
  async stopVoiceToneAnalysisTask(
    i: { readonly VoiceConnectorId: string; readonly VoiceToneAnalysisTaskId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("POST", `${VC}/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}`, {
      p: [i.VoiceConnectorId, i.VoiceToneAnalysisTaskId],
      q: { operation: "stop" },
      ...o,
    });
  }

  /** `POST /tags?operation=tag-resource`. */
  async tagResource(i: { readonly ResourceARN: string; readonly Tags: readonly Tag[] }, o?: RequestOptions): Promise<void> {
    await this.send("POST", TAGS, { q: { operation: "tag-resource" }, b: i, ...o });
  }

  /** `POST /tags?operation=untag-resource`. */
  async untagResource(
    i: { readonly ResourceARN: string; readonly TagKeys: readonly string[] },
    o?: RequestOptions
  ): Promise<void> {
    await this.send("POST", TAGS, { q: { operation: "untag-resource" }, b: i, ...o });
  }

  /** `POST /sip-media-applications/{sipMediaApplicationId}/calls/{transactionId}`. */
  updateSipMediaApplicationCall(
    i: {
      readonly sipMediaApplicationId: string;
      readonly transactionId: string;
      readonly Arguments: Readonly<Record<string, string>>;
    },
    o?: RequestOptions
  ): Promise<{ readonly SipMediaApplicationCall?: SipMediaApplicationCall }> {
    return this.send("POST", `${SMA}/${SMAID}/calls/{transactionId}`, {
      p: [i.sipMediaApplicationId, i.transactionId],
      b: { Arguments: i.Arguments },
      ...o,
    });
  }

  /** `POST /emergency-calling/address`. */
  validateE911Address(
    i: {
      readonly AwsAccountId: string;
      readonly StreetNumber: string;
      readonly StreetInfo: string;
      readonly City: string;
      readonly State: string;
      readonly Country: string;
      readonly PostalCode: string;
    },
    o?: RequestOptions
  ): Promise<{
    readonly ValidationResult?: number;
    readonly AddressExternalId?: string;
    readonly Address?: Readonly<Record<string, string>>;
    readonly CandidateAddressList?: readonly Readonly<Record<string, string>>[];
  }> {
    return this.send("POST", "/emergency-calling/address", { b: i, ...o });
  }

  private async send<T>(method: string, template: string, args: CallArgs = {}): Promise<T> {
    const path = fill(template, args.p ?? []);
    const url = this.buildUrl(path, args.q);
    const payload = args.b === undefined ? undefined : this.encode(args.b);
    const caller = args.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (caller?.aborted) {
        throw caller.reason instanceof Error ? caller.reason : new Error("aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      caller?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...args.headers })) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = readBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRY.includes(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await wait(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`${response.status} ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (caller?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await wait(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forward);
      }
    }

    throw new Error(`${method} ${path}`);
  }

  /** Reject hostile payloads, then serialize within the body size budget. */
  private encode(body: unknown): string {
    assertSafePayload(body);
    const text = JSON.stringify(body);
    if (utf8Length(text) > MAX_BODY_BYTES) {
      throw new Error("Input exceeds maximum size");
    }
    return text;
  }
}

/** Convenience factory mirroring `new ChimeVoiceClient(options)`. */
export function createClient(options: ClientOptions = {}): ChimeVoiceClient {
  return new ChimeVoiceClient(options);
}
