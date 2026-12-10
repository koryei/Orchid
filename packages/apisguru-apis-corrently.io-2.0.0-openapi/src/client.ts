/**
 * Zero-dependency TypeScript SDK for the Corrently.io API (v2.0).
 * Built on pure Web Standards: fetch, URL, Headers, AbortController.
 */
import { requestJson, type CoreClientConfig } from "@factory/core";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/alternative/easee/lastSessions", operationId: "easeeSessions" },
  { method: "GET", path: "/alternative/ocpp/lastSessions", operationId: "ocppSessions" },
  { method: "GET", path: "/alternative/openmeter/activities", operationId: "omActivities" },
  { method: "GET", path: "/alternative/openmeter/meters", operationId: "omMeters" },
  { method: "GET", path: "/alternative/openmeter/readings", operationId: "omReadings" },
  { method: "GET", path: "/gsi/bestHour", operationId: "gsiBesthour" },
  { method: "GET", path: "/gsi/dispatch", operationId: "gsiDispatch" },
  { method: "GET", path: "/gsi/marketdata", operationId: "gsiMarketdata" },
  { method: "GET", path: "/gsi/prediction", operationId: "gsiPrediction" },
  { method: "GET", path: "/metering/reading", operationId: "meteringGet" },
  { method: "POST", path: "/metering/reading", operationId: "meteringPost" },
  { method: "POST", path: "/quittung/commit", operationId: "quittungComit" },
  { method: "POST", path: "/quittung/create", operationId: "quittungCreate" },
  { method: "POST", path: "/quittung/prepare", operationId: "quittungPrepare" },
  { method: "POST", path: "/quittung/tse", operationId: "quittungTSE" },
  { method: "POST", path: "/quittung/tsedata", operationId: "quittungTSEData" },
  { method: "POST", path: "/quittung/tsesignature", operationId: "quittungTSEsignature" },
  { method: "GET", path: "/quittung/zugferd", operationId: "quittungZugferd" },
  { method: "GET", path: "/stromkonto/balances", operationId: "stromkontoBalances" },
  { method: "GET", path: "/stromkonto/choices", operationId: "stromkontoChoices" },
  { method: "POST", path: "/stromkonto/login", operationId: "stromkontoLogin" },
  { method: "POST", path: "/stromkonto/prepareTransaction", operationId: "prepareTransaction" },
  { method: "POST", path: "/stromkonto/register", operationId: "stromkontoRegister" },
  { method: "GET", path: "/tariff/components", operationId: "tariffcomponents" },
  { method: "GET", path: "/tariff/slph0", operationId: "tariffSLPH0" },
  { method: "GET", path: "/wim/status", operationId: "wimstatus" },
];

export const DEFAULT_BASE_URL = "https://api.corrently.io/v2.0";

export interface Transactions {
  cashier?: string;
  timeStamp?: number;
  txid?: string;
  txtype?: string;
  value?: number;
}

export type BalanceVariation = "gsb" | "erzeugung" | "eigenstrom" | "co2" | "baeume";

export interface Balance {
  balance?: number;
  haben?: number;
  soll?: number;
  txs?: Transactions[];
  variation?: BalanceVariation;
}

export interface DispatchLocation {
  energy?: number;
  location?: Record<string, unknown>;
}

export interface ForecastItem {
  co2_g_oekostrom?: number;
  energyprice?: number;
  epochtime?: number;
  gsi?: number;
  scaled?: boolean;
  sci?: number;
  timeStamp?: number;
}

export interface MarketData {
  end_timestamp?: number;
  marketprice?: number;
  start_timestamp?: number;
}

export interface Tariffh0 {
  ap?: number;
  gp?: number;
}

export interface ComponentsH0 {
  components?: ComponentsH0[];
  describtion?: string;
  mutlityplier?: string;
  per?: number;
  sum?: number;
}

export interface EaseeCharger {
  id?: string;
  lastSession?: string;
  name?: string;
}

export interface OmMeter {
  currentScalingFactor?: number;
  loadProfileType?: string;
  location?: string;
  manufacturerId?: string;
  measurementType?: string;
  meta?: string;
  meterId?: string;
  scalingFactor?: number;
  type?: string;
  voltageScalingFactor?: number;
}

export interface MeterReading {
  "1.8.0"?: number;
  "1.8.1"?: number;
  "1.8.2"?: number;
  _processingTime?: number;
  account?: string;
  co2_g_oekostrom?: number;
  co2_g_standard?: number;
  credits?: unknown;
  timeStamp?: number;
  ttl?: number;
}

export interface MeterReadingInput {
  "1.8.0"?: number;
  account?: string;
  energy?: number;
  secret?: string;
  value?: number;
  zip?: string;
}

export interface GsiDispatch {
  avg_distance_km?: number;
  dispatch_from?: DispatchLocation[];
  dispatch_target?: DispatchLocation[];
  postmix?: Record<string, unknown>;
  premix?: Record<string, unknown>;
  timeframe?: { end?: number; start?: number };
}

export interface GsiPrediction {
  forecast?: ForecastItem[];
  location?: { city?: string; zip?: string };
  matrix?: { h0?: { avg_1?: string; avg_2?: string; avg_3?: string } };
}

export interface GsiMarketData {
  data?: MarketData[];
}

export interface WimStatus {
  wim_started?: number;
  wim_status?: string;
}

export interface QuittungTseData {
  algorithmus?: string;
  clientid?: string;
  end?: string;
  serialnumber?: string;
  signaturecnt?: number;
  start?: string;
  timeformat?: string;
  txcnt?: number;
}

export interface QuittungTse {
  data?: QuittungTseData;
  publickey?: string;
  raw?: string;
  signature?: string;
}

export interface StromkontoLoginResult {
  status?: "registered" | "unregistered";
}

export type EaseeSessionsParams = { username?: string; password?: string };
export type GsiBestHourParams = { zip?: string; key?: string; timeframe?: number; hours?: number };
export type GsiDispatchParams = { zip?: string; key?: string };
export type GsiMarketdataParams = { zip?: string };
export type GsiPredictionParams = { zip?: string; key?: string };
export type MeteringGetParams = { account?: string };
export type AccountParams = { account?: string };
export type TariffComponentsParams = {
  zipcode?: string;
  email?: string;
  kwha?: number;
  milliseconds?: number;
  wh?: number;
};
export type TariffSlpH0Params = { zipcode?: string };
export type WimStatusParams = { vid?: string };
export type QuittungAccountBody = { account?: string };
export type QuittungCreateBody = { email: string };
export type LoginBody = { email: string };
export type PrepareTransactionBody = {
  account?: string;
  signature?: string;
  to?: string;
  value?: number;
  variation?: BalanceVariation;
};
export type RegisterBody = {
  email?: string;
  first_name?: string;
  last_name?: string;
  zipcode?: string;
};

export class CorrentlyClient {
  private readonly config: CoreClientConfig;

  constructor(options: ClientOptions = {}) {
    this.config = {
      baseUrl: options.baseUrl ?? DEFAULT_BASE_URL,
      headers: options.headers,
      fetch: options.fetch,
      maxRetries: options.maxRetries,
      baseDelayMs: options.baseDelayMs,
      timeoutMs: options.timeoutMs,
    };
  }

  private call<T>(
    method: string,
    path: string,
    opts?: { query?: Record<string, unknown>; body?: unknown }
  ): Promise<T> {
    return requestJson<T>(this.config, method, path, opts);
  }

  /** Last session info for every easee wallbox the user has access to. */
  easeeSessions(params: EaseeSessionsParams = {}): Promise<EaseeCharger[]> {
    return this.call<EaseeCharger[]>("GET", "/alternative/easee/lastSessions", { query: params });
  }

  /** Last session info of the OCPP cloud service. */
  ocppSessions(): Promise<EaseeCharger[]> {
    return this.call<EaseeCharger[]>("GET", "/alternative/ocpp/lastSessions");
  }

  /** Available meters in the OpenMETER project (activities). */
  omActivities(): Promise<OmMeter[]> {
    return this.call<OmMeter[]>("GET", "/alternative/openmeter/activities");
  }

  /** Available meters in the OpenMETER project. */
  omMeters(): Promise<OmMeter[]> {
    return this.call<OmMeter[]>("GET", "/alternative/openmeter/meters");
  }

  /** Available meters in the OpenMETER project (readings). */
  omReadings(): Promise<OmMeter[]> {
    return this.call<OmMeter[]>("GET", "/alternative/openmeter/readings");
  }

  /** Whether a device should run now to use the most regional green energy. */
  gsiBesthour(params: GsiBestHourParams = {}): Promise<boolean> {
    return this.call<boolean>("GET", "/gsi/bestHour", { query: params });
  }

  /** Green energy dispatch schedule for a location. */
  gsiDispatch(params: GsiDispatchParams = {}): Promise<GsiDispatch> {
    return this.call<GsiDispatch>("GET", "/gsi/dispatch", { query: params });
  }

  /** Energy market prices derived from the GreenPowerIndex. */
  gsiMarketdata(params: GsiMarketdataParams = {}): Promise<GsiMarketData> {
    return this.call<GsiMarketData>("GET", "/gsi/marketdata", { query: params });
  }

  /** GreenPowerIndex prediction for a German zipcode. */
  gsiPrediction(params: GsiPredictionParams = {}): Promise<GsiPrediction> {
    return this.call<GsiPrediction>("GET", "/gsi/prediction", { query: params });
  }

  /** Retrieve a metered reading for a Stromkonto account. */
  meteringGet(params: MeteringGetParams = {}): Promise<MeterReading> {
    return this.call<MeterReading>("GET", "/metering/reading", { query: params });
  }

  /** Post a meter reading and receive the decorated green/grey split. */
  meteringPost(body: MeterReadingInput): Promise<MeterReading> {
    return this.call<MeterReading>("POST", "/metering/reading", { body });
  }

  /** Finalize a collected receipt and receive its token. */
  quittungCommit(body: QuittungAccountBody = {}): Promise<string> {
    return this.call<string>("POST", "/quittung/commit", { body });
  }

  /** Create a receipt for an energy delivery (Germany only). */
  quittungCreate(body: QuittungCreateBody): Promise<string> {
    return this.call<string>("POST", "/quittung/create", { body });
  }

  /** Collect receipt data across several requests. */
  quittungPrepare(body: QuittungAccountBody = {}): Promise<string> {
    return this.call<string>("POST", "/quittung/prepare", { body });
  }

  /** Retrieve TSE signature data for a receipt. */
  quittungTSE(params: AccountParams = {}): Promise<QuittungTse> {
    return this.call<QuittungTse>("POST", "/quittung/tse", { query: params });
  }

  /** Retrieve the TSE raw input string for a receipt. */
  quittungTSEData(params: AccountParams = {}): Promise<unknown> {
    return this.call<unknown>("POST", "/quittung/tsedata", { query: params });
  }

  /** Retrieve the TSE digital signature for a receipt. */
  quittungTSEsignature(params: AccountParams = {}): Promise<unknown> {
    return this.call<unknown>("POST", "/quittung/tsesignature", { query: params });
  }

  /** Retrieve the Zugferd XML of a receipt. */
  quittungZugferd(params: AccountParams = {}): Promise<unknown> {
    return this.call<unknown>("GET", "/quittung/zugferd", { query: params });
  }

  /** Ledger balances of a Stromkonto account. */
  stromkontoBalances(params: AccountParams = {}): Promise<Balance[]> {
    return this.call<Balance[]>("GET", "/stromkonto/balances", { query: params });
  }

  /** Signable choices (contract changes) for a customer. */
  stromkontoChoices(params: AccountParams = {}): Promise<Balance[]> {
    return this.call<Balance[]>("GET", "/stromkonto/choices", { query: params });
  }

  /** Login via mail and report the registration status. */
  stromkontoLogin(body: LoginBody): Promise<StromkontoLoginResult> {
    return this.call<StromkontoLoginResult>("POST", "/stromkonto/login", { body });
  }

  /** Prepare a ledger transfer between two Stromkonten. */
  prepareTransaction(body: PrepareTransactionBody): Promise<unknown> {
    return this.call<unknown>("POST", "/stromkonto/prepareTransaction", { body });
  }

  /** Register a new Stromkonto for an email address. */
  stromkontoRegister(body: RegisterBody): Promise<unknown> {
    return this.call<unknown>("POST", "/stromkonto/register", { body });
  }

  /** Cost components of an energy tariff for a private household. */
  tariffComponents(params: TariffComponentsParams = {}): Promise<ComponentsH0> {
    return this.call<ComponentsH0>("GET", "/tariff/components", { query: params });
  }

  /** Standard load profile H0 tariff information. */
  tariffSLPH0(params: TariffSlpH0Params = {}): Promise<Tariffh0[]> {
    return this.call<Tariffh0[]>("GET", "/tariff/slph0", { query: params });
  }

  /** Status of an existing metering change and allocation process. */
  wimStatus(params: WimStatusParams = {}): Promise<WimStatus> {
    return this.call<WimStatus>("GET", "/wim/status", { query: params });
  }
}

export function createClient(options: ClientOptions = {}): CorrentlyClient {
  return new CorrentlyClient(options);
}
