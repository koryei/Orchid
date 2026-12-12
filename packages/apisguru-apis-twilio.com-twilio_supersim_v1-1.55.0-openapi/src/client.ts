/**
 * Zero-dependency TypeScript SDK for the Twilio Super SIM API.
 *
 * Every operation is one row of the shared endpoint table; the request
 * pipeline, credential store and defensive guards live in `@factory/core`.
 * Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `TextEncoder` and `btoa`.
 */
import { TokenStore } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/auth";
import {
  ApiError,
  buildEndpointUrl,
  send,
  type EngineConfig,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/engine";
import { camel, pathParams } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/names";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/routes";
import type {
  BillingPeriod,
  ClientOptions,
  EsimProfile,
  FetchLike,
  Fleet,
  FormValue,
  IpCommand,
  Network,
  NetworkAccessProfile,
  NetworkAccessProfileNetwork,
  Page,
  QueryValue,
  RequestOptions,
  SettingsUpdate,
  Sim,
  SimIpAddress,
  SmsCommand,
  UsageRecord,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/types";

export { ApiError, SDK_ENDPOINTS };
export { TokenStore } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/auth";
export {
  assertSafeKey,
  redactSecrets,
  redactValue,
  retryAfterMs,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/guards";
export { pageItems } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/types";
export type * from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/types";
export type { EndpointSpec } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/names";

const BASE = "https://supersim.twilio.com";

/**
 * Typed client for the Twilio Super SIM API.
 *
 * One generic request pipeline serves every operation; {@link SDK_ENDPOINTS}
 * is the single source of truth for method, path and operation id.
 *
 * @example
 * const client = new SupersimClient({ accountSid, authToken });
 * const sims = await client.listSim({ PageSize: 10 });
 */
export class SupersimClient {
  readonly baseUrl: string;
  private readonly cfg: EngineConfig;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.cfg = {
      baseUrl: this.baseUrl,
      headers: options.headers ?? {},
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      fetch: options.fetch ?? globalThis.fetch,
      accountSid: options.accountSid,
      authToken: options.authToken,
      tokenStore:
        options.authProvider === undefined ? undefined : new TokenStore(options.authProvider),
    };
    const table = this as unknown as Record<string, unknown>;
    for (const entry of SDK_ENDPOINTS) {
      table[camel(entry.operationId)] = (...args: unknown[]): Promise<unknown> =>
        this.call(entry.method, entry.path, args);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    return buildEndpointUrl(this.baseUrl, path, pathParams, query);
  }

  /** Dispatch one table row through the shared request pipeline. */
  private call(method: string, path: string, args: readonly unknown[]): Promise<unknown> {
    const names = pathParams(path);
    const slots: Record<string, string> = {};
    names.forEach((name, index) => {
      slots[name] = String(args[index]);
    });
    const params = (args[names.length] ?? {}) as Record<string, QueryValue>;
    const options = (args[names.length + 1] ?? {}) as RequestOptions;
    const form = method !== "GET" && method !== "DELETE";
    return send(
      this.cfg,
      method,
      path,
      slots,
      form ? {} : params,
      form ? (params as Record<string, FormValue>) : undefined,
      options
    );
  }
}

/**
 * Typed operation signature for every row of the endpoint table, merged into
 * {@link SupersimClient}. These declarations are erased at build time; the
 * runtime implementation is installed once from the table.
 */
export interface SupersimClient {
  listEsimProfile(...args: unknown[]): Promise<Page<"esim_profiles", EsimProfile>>;
  createEsimProfile(...args: unknown[]): Promise<EsimProfile>;
  fetchEsimProfile(...args: unknown[]): Promise<EsimProfile>;
  listFleet(...args: unknown[]): Promise<Page<"fleets", Fleet>>;
  createFleet(...args: unknown[]): Promise<Fleet>;
  fetchFleet(...args: unknown[]): Promise<Fleet>;
  updateFleet(...args: unknown[]): Promise<Fleet>;
  listIpCommand(...args: unknown[]): Promise<Page<"ip_commands", IpCommand>>;
  createIpCommand(...args: unknown[]): Promise<IpCommand>;
  fetchIpCommand(...args: unknown[]): Promise<IpCommand>;
  listNetworkAccessProfile(...args: unknown[]): Promise<Page<"network_access_profiles", NetworkAccessProfile>>;
  createNetworkAccessProfile(...args: unknown[]): Promise<NetworkAccessProfile>;
  listNetworkAccessProfileNetwork(...args: unknown[]): Promise<Page<"networks", NetworkAccessProfileNetwork>>;
  createNetworkAccessProfileNetwork(...args: unknown[]): Promise<NetworkAccessProfileNetwork>;
  deleteNetworkAccessProfileNetwork(...args: unknown[]): Promise<void>;
  fetchNetworkAccessProfileNetwork(...args: unknown[]): Promise<NetworkAccessProfileNetwork>;
  fetchNetworkAccessProfile(...args: unknown[]): Promise<NetworkAccessProfile>;
  updateNetworkAccessProfile(...args: unknown[]): Promise<NetworkAccessProfile>;
  listNetwork(...args: unknown[]): Promise<Page<"networks", Network>>;
  fetchNetwork(...args: unknown[]): Promise<Network>;
  listSettingsUpdate(...args: unknown[]): Promise<Page<"settings_updates", SettingsUpdate>>;
  listSim(...args: unknown[]): Promise<Page<"sims", Sim>>;
  createSim(...args: unknown[]): Promise<Sim>;
  fetchSim(...args: unknown[]): Promise<Sim>;
  updateSim(...args: unknown[]): Promise<Sim>;
  listBillingPeriod(...args: unknown[]): Promise<Page<"billing_periods", BillingPeriod>>;
  listSimIpAddress(...args: unknown[]): Promise<Page<"ip_addresses", SimIpAddress>>;
  listSmsCommand(...args: unknown[]): Promise<Page<"sms_commands", SmsCommand>>;
  createSmsCommand(...args: unknown[]): Promise<SmsCommand>;
  fetchSmsCommand(...args: unknown[]): Promise<SmsCommand>;
  listUsageRecord(...args: unknown[]): Promise<Page<"usage_records", UsageRecord>>;
}

/** Convenience factory mirroring `new SupersimClient(options)`. */
export function createClient(options: ClientOptions = {}): SupersimClient {
  return new SupersimClient(options);
}

export type { FetchLike };
