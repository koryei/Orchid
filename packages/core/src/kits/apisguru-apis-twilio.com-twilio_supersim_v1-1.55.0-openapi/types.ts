/**
 * Public type surface of the Twilio Super SIM SDK and MCP server.
 *
 * Everything here is erased at build time: resource shapes, parameter
 * interfaces, pagination envelopes and client options.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value that may be absent on a Twilio resource payload. */
export type Nullable<T> = T | null;

/** HTTP method accepted by the callback-related form fields. */
export type HttpMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Direction of an IP or SMS command relative to the Super SIM. */
export type CommandDirection = "to_sim" | "from_sim";

/** Scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a form-encoded request body field. */
export type FormValue = QueryValue | readonly string[];

/** Pagination metadata returned by every list operation. */
export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: Nullable<string>;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: Nullable<string>;
  readonly url?: string;
}

/** Discriminator for the collection property of a list response. */
export type CollectionKey =
  | "esim_profiles"
  | "fleets"
  | "ip_commands"
  | "network_access_profiles"
  | "networks"
  | "settings_updates"
  | "sims"
  | "billing_periods"
  | "ip_addresses"
  | "sms_commands"
  | "usage_records";

/** Typed list envelope keyed by the collection property of the operation. */
export type Page<K extends CollectionKey, T> = { readonly meta?: PageMeta } & {
  readonly [P in K]?: readonly T[];
};

/** Constructor options for {@link SupersimClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://supersim.twilio.com`. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio Auth Token used for HTTP Basic authentication. */
  authToken?: string;
  /** Async credential source; concurrent callers share one in-flight refresh. */
  authProvider?: AuthProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common pagination parameters shared by every list operation. */
export interface PageParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** eSIM Profile that can be loaded onto a consumer eUICC SIM. */
export interface EsimProfile {
  readonly account_sid?: Nullable<string>;
  readonly activation_code?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly eid?: Nullable<string>;
  readonly error_code?: Nullable<string>;
  readonly error_message?: Nullable<string>;
  readonly iccid?: Nullable<string>;
  readonly matching_id?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly smdp_plus_address?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Fleet of Super SIMs sharing network and command settings. */
export interface Fleet {
  readonly account_sid?: Nullable<string>;
  readonly data_enabled?: Nullable<boolean>;
  readonly data_limit?: Nullable<number>;
  readonly data_metering?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly ip_commands_method?: Nullable<string>;
  readonly ip_commands_url?: Nullable<string>;
  readonly network_access_profile_sid?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sms_commands_enabled?: Nullable<boolean>;
  readonly sms_commands_method?: Nullable<string>;
  readonly sms_commands_url?: Nullable<string>;
  readonly unique_name?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Machine-to-machine IP command sent to or from a Super SIM. */
export interface IpCommand {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly device_ip?: Nullable<string>;
  readonly device_port?: Nullable<number>;
  readonly direction?: Nullable<string>;
  readonly payload?: Nullable<string>;
  readonly payload_type?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_iccid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Mobile operator network a Super SIM can connect to. */
export interface Network {
  readonly friendly_name?: Nullable<string>;
  readonly identifiers?: Nullable<readonly unknown[]>;
  readonly iso_country?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Profile controlling which cellular networks a Fleet may use. */
export interface NetworkAccessProfile {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly links?: Nullable<Record<string, unknown>>;
  readonly sid?: Nullable<string>;
  readonly unique_name?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Network attached to a Network Access Profile. */
export interface NetworkAccessProfileNetwork {
  readonly friendly_name?: Nullable<string>;
  readonly identifiers?: Nullable<readonly unknown[]>;
  readonly iso_country?: Nullable<string>;
  readonly network_access_profile_sid?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Settings update applied to a Super SIM. */
export interface SettingsUpdate {
  readonly date_completed?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly iccid?: Nullable<string>;
  readonly packages?: Nullable<readonly unknown[]>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly status?: Nullable<string>;
}

/** Individual IoT Super SIM. */
export interface Sim {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly fleet_sid?: Nullable<string>;
  readonly iccid?: Nullable<string>;
  readonly links?: Nullable<Record<string, unknown>>;
  readonly sid?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly unique_name?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Billing period of a Super SIM. */
export interface BillingPeriod {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly end_time?: Nullable<string>;
  readonly period_type?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly start_time?: Nullable<string>;
}

/** IP address assigned to a Super SIM. */
export interface SimIpAddress {
  readonly ip_address?: Nullable<string>;
  readonly ip_address_version?: Nullable<string>;
}

/** Machine-to-machine SMS command sent to or from a SIM. */
export interface SmsCommand {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly direction?: Nullable<string>;
  readonly payload?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Usage information for Super SIM resources. */
export interface UsageRecord {
  readonly account_sid?: Nullable<string>;
  readonly billed_unit?: Nullable<string>;
  readonly data_download?: Nullable<number>;
  readonly data_total?: Nullable<number>;
  readonly data_total_billed?: Nullable<number>;
  readonly data_upload?: Nullable<number>;
  readonly fleet_sid?: Nullable<string>;
  readonly iso_country?: Nullable<string>;
  readonly network_sid?: Nullable<string>;
  readonly period?: unknown;
  readonly sim_sid?: Nullable<string>;
}

/** Parameters of `GET /v1/ESimProfiles`. */
export interface ListEsimProfileParams extends PageParams {
  Eid?: string;
  SimSid?: string;
  Status?: string;
}

/** Form body of `POST /v1/ESimProfiles`. */
export interface CreateEsimProfileParams {
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  Eid?: string;
  GenerateMatchingId?: boolean;
}

/** Parameters of `GET /v1/Fleets`. */
export interface ListFleetParams extends PageParams {
  NetworkAccessProfile?: string;
}

/** Form body of `POST /v1/Fleets`. */
export interface CreateFleetParams {
  DataEnabled?: boolean;
  DataLimit?: number;
  IpCommandsMethod?: HttpMethod;
  IpCommandsUrl?: string;
  NetworkAccessProfile: string;
  SmsCommandsEnabled?: boolean;
  SmsCommandsMethod?: HttpMethod;
  SmsCommandsUrl?: string;
  UniqueName?: string;
}

/** Form body of `POST /v1/Fleets/{Sid}`. */
export interface UpdateFleetParams {
  DataLimit?: number;
  IpCommandsMethod?: HttpMethod;
  IpCommandsUrl?: string;
  NetworkAccessProfile?: string;
  SmsCommandsMethod?: HttpMethod;
  SmsCommandsUrl?: string;
  UniqueName?: string;
}

/** Parameters of `GET /v1/IpCommands`. */
export interface ListIpCommandParams extends PageParams {
  Sim?: string;
  SimIccid?: string;
  Status?: string;
  Direction?: CommandDirection;
}

/** Form body of `POST /v1/IpCommands`. */
export interface CreateIpCommandParams {
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  DevicePort: number;
  Payload: string;
  PayloadType?: "text" | "binary";
  Sim: string;
}

/** Form body of `POST /v1/NetworkAccessProfiles`. */
export interface CreateNetworkAccessProfileParams {
  Networks?: readonly string[];
  UniqueName?: string;
}

/** Form body of `POST /v1/NetworkAccessProfiles/{Sid}`. */
export interface UpdateNetworkAccessProfileParams {
  UniqueName?: string;
}

/** Form body of `POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks`. */
export interface CreateNetworkAccessProfileNetworkParams {
  Network: string;
}

/** Parameters of `GET /v1/Networks`. */
export interface ListNetworkParams extends PageParams {
  IsoCountry?: string;
  Mcc?: string;
  Mnc?: string;
}

/** Parameters of `GET /v1/SettingsUpdates`. */
export interface ListSettingsUpdateParams extends PageParams {
  Sim?: string;
  Status?: string;
}

/** Parameters of `GET /v1/Sims`. */
export interface ListSimParams extends PageParams {
  Status?: string;
  Fleet?: string;
  Iccid?: string;
}

/** Form body of `POST /v1/Sims`. */
export interface CreateSimParams {
  Iccid: string;
  RegistrationCode: string;
}

/** Form body of `POST /v1/Sims/{Sid}`. */
export interface UpdateSimParams {
  AccountSid?: string;
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  Fleet?: string;
  Status?: "ready" | "active" | "inactive";
  UniqueName?: string;
}

/** Parameters of `GET /v1/SmsCommands`. */
export interface ListSmsCommandParams extends PageParams {
  Sim?: string;
  Status?: string;
  Direction?: CommandDirection;
}

/** Form body of `POST /v1/SmsCommands`. */
export interface CreateSmsCommandParams {
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  Payload: string;
  Sim: string;
}

/** Parameters of `GET /v1/UsageRecords`. */
export interface ListUsageRecordParams extends PageParams {
  Sim?: string;
  Fleet?: string;
  Network?: string;
  IsoCountry?: string;
  Group?: "sim" | "fleet" | "network" | "isoCountry";
  Granularity?: "hour" | "day" | "all";
  StartTime?: string;
  EndTime?: string;
}

/** Async credential source used for rotating tokens. */
export type AuthProvider = () => Promise<AuthCredentials>;

/** Resolved HTTP Basic credentials. */
export interface AuthCredentials {
  readonly accountSid: string;
  readonly authToken: string;
}

/** Extract the records of a list envelope, tolerating a missing collection. */
export function pageItems<K extends CollectionKey, T>(page: Page<K, T>, key: K): readonly T[] {
  return page[key] ?? [];
}
