/**
 * Zero-dependency TypeScript SDK for the iSendPro SMS API
 * (`apisguru-apis-isendpro.com-1.1.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/campagne", operationId: "getCampagne" },
  { method: "POST", path: "/comptage", operationId: "comptage" },
  { method: "GET", path: "/credit", operationId: "getCredit" },
  { method: "POST", path: "/dellistenoire", operationId: "delListeNoire" },
  { method: "POST", path: "/getlistenoire", operationId: "getListeNoire" },
  { method: "POST", path: "/hlr", operationId: "getHlr" },
  { method: "POST", path: "/repertoire", operationId: "repertoireCrea" },
  { method: "PUT", path: "/repertoire", operationId: "repertoire" },
  { method: "POST", path: "/setlistenoire", operationId: "setListeNoire" },
  { method: "POST", path: "/shortlink", operationId: "addShortlink" },
  { method: "POST", path: "/sms", operationId: "sendSms" },
  { method: "POST", path: "/smsmulti", operationId: "sendSmsMulti" },
  { method: "POST", path: "/subaccount", operationId: "subaccountAdd" },
  { method: "PUT", path: "/subaccount", operationId: "subaccountEdit" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `keyid` used when a call omits it. */
  keyid?: string;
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

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** `GET /campagne` query parameters. */
export interface CampagneParams {
  keyid?: string;
  rapportCampagne: "1";
  date_deb: string;
  date_fin: string;
}

/** `GET /credit` query parameters. */
export interface CreditParams {
  keyid?: string;
  credit: "1" | "2";
}

/** `POST /dellistenoire` query parameters. */
export interface DelListeNoireParams {
  keyid?: string;
  delListeNoire: "1";
  num: string;
}

/** `POST /getlistenoire` query parameters. */
export interface GetListeNoireParams {
  keyid?: string;
  getListeNoire: "1";
}

/** `POST /setlistenoire` query parameters. */
export interface SetListeNoireParams {
  keyid?: string;
  setlisteNoire: "1";
  num: string;
}

/** `POST /comptage` request body. */
export interface ComptageRequest {
  comptage: "1";
  keyid: string;
  num: string;
  sms: string;
  emetteur?: string;
  date_envoi?: string;
  gmt_zone?: string;
  nostop?: string;
  numAzur?: "1";
  smslong?: "999";
  tracker?: string;
  ucs2?: string;
}

/** `POST /hlr` request body. */
export interface HlrRequest {
  getHLR: "1";
  keyid: string;
  num: string[];
}

/** `POST /repertoire` request body. */
export interface RepertoireCreateRequest {
  keyid: string;
  repertoireEdit: "create";
  repertoireNom: string;
}

/** Contact columns accepted by `PUT /repertoire`. */
export interface RepertoireContactFields {
  champ1?: string[];
  champ2?: string[];
  champ3?: string[];
  champ4?: string[];
  champ5?: string[];
  champ6?: string[];
  champ7?: string[];
  champ8?: string[];
  champ9?: string[];
  champ10?: string[];
  champ11?: string[];
  champ12?: string[];
  champ13?: string[];
  champ14?: string[];
  champ15?: string[];
  champ16?: string[];
  champ17?: string[];
  champ18?: string[];
  champ19?: string[];
  champ20?: string[];
  champ21?: string[];
  champ22?: string[];
  champ23?: string[];
  champ24?: string[];
  champ25?: string[];
  champ26?: string[];
  champ27?: string[];
}

/** `PUT /repertoire` request body. */
export interface RepertoireModifRequest extends RepertoireContactFields {
  keyid: string;
  num: string[];
  repertoireEdit: "add" | "del";
  repertoireId: string;
}

/** `POST /shortlink` request body. */
export interface ShortlinkRequest {
  keyid: string;
  shortlink: string;
}

/** `POST /sms` request body. */
export interface SmsUniqueRequest {
  keyid: string;
  num: string;
  sms: string;
  emetteur?: string;
  date_envoi?: string;
  gmt_zone?: string;
  nostop?: string;
  numAzur?: "1";
  smslong?: string;
  tracker?: string;
  ucs2?: string;
}

/** `POST /smsmulti` request body. */
export interface SmsRequest {
  keyid: string;
  num: string[];
  sms: string[];
  emetteur?: string;
  date_envoi?: string;
  gmt_zone?: string;
  nostop?: string;
  numAzur?: "1";
  repertoireId?: string;
  smslong?: string;
  tracker?: string[];
  ucs2?: string;
}

/** `POST /subaccount` request body. */
export interface SubaccountAddRequest {
  keyid: string;
  subAccountEdit: "addAccount";
  subAccountLogin: string;
  subAccountPassword: string;
}

/** `PUT /subaccount` request body. */
export interface SubaccountEditRequest {
  keyid: string;
  subAccountEdit: "setPrice" | "addCredit" | "setRestriction";
  subAccountKeyId?: string;
  subAccountAddCredit?: string;
  subAccountCountryCode?: string;
  subAccountPrice?: string;
  subAccountRestrictionStop?: "0" | "1";
  subAccountRestrictionTime?: "0" | "1";
}

/** `POST /comptage` response. */
export interface ComptageReponse {
  etat?: {
    etat?: { nb_caractere?: string; nb_sms?: string; tel?: string }[];
  };
}

/** `GET /credit` response. */
export interface CreditResponse {
  etat?: { credit?: number; quantite?: string };
}

/** Generic error envelope returned for 400 responses. */
export interface Erreur {
  etat?: { etat?: { code?: string; message?: string }[] };
}

/** `POST /hlr` response. */
export interface HlrReponse {
  etat?: { etat: { operateur: string; tel: string }[] };
}

/** Blacklist responses for `POST /setlistenoire` and `POST /dellistenoire`. */
export interface ListeNoireReponse {
  etat?: { etat: { listeNoire: string; tel: string }[] };
}

/** `POST /repertoire` response. */
export interface RepertoireCreateReponse {
  etat?: { etat?: { code: string; message?: string; repertoireId?: string }[] };
}

/** `PUT /repertoire` response. */
export interface RepertoireModifReponse {
  etat?: { etat?: { code: string; message?: string; repertoireId?: string; tel?: string }[] };
}

/** `POST /shortlink` response. */
export interface ShortlinkResponse {
  etat?: { etat?: { code?: number; message?: string; shortlink?: string }[] };
}

/** SMS send responses for `POST /sms` and `POST /smsmulti`. */
export interface SmsReponse {
  etat?: { etat?: { code?: number; message?: string; smslong?: string; tel?: string }[] };
}

/** `POST /subaccount` response. */
export interface SubaccountAddResponse {
  etat?: {
    etat?: {
      code?: number;
      message?: string;
      subAccountId?: string;
      subAccountKeyId?: string;
      subAccountLogin?: string;
    }[];
  };
}

/** `PUT /subaccount` response. */
export interface SubaccountResponse {
  etat?: {
    etat?: { code?: string; message?: string; subAccountId?: string; subAccountKeyid?: string }[];
  };
}

const DEFAULT_BASE_URL = "https://apirest.isendpro.com/cgi-bin";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

interface RequestInit2 {
  query?: Record<string, QueryValue>;
  body?: unknown;
  responseType?: "json" | "text";
  options?: RequestOptions;
}

/**
 * Typed client for the iSendPro SMS API.
 *
 * @example
 * const client = new OrchidClient({ keyid: process.env.ISENDPRO_KEYID });
 * const credit = await client.getCredit({ credit: "1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly keyid: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.keyid = options.keyid;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /campagne` — SMS sent over a date range (zipped CSV report). */
  async getCampagne(params: CampagneParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/campagne", {
      query: {
        keyid: this.keyed(params.keyid),
        rapportCampagne: params.rapportCampagne,
        date_deb: params.date_deb,
        date_fin: params.date_fin,
      },
      responseType: "text",
      options,
    });
  }

  /** `POST /comptage` — count the SMS needed for a message. */
  async comptage(body: ComptageRequest, options: RequestOptions = {}): Promise<ComptageReponse> {
    return this.request<ComptageReponse>("POST", "/comptage", { body, options });
  }

  /** `GET /credit` — remaining credit of the account. */
  async getCredit(params: CreditParams, options: RequestOptions = {}): Promise<CreditResponse> {
    return this.request<CreditResponse>("GET", "/credit", {
      query: { keyid: this.keyed(params.keyid), credit: params.credit },
      options,
    });
  }

  /** `POST /dellistenoire` — remove a number from the blacklist. */
  async delListeNoire(
    params: DelListeNoireParams,
    options: RequestOptions = {}
  ): Promise<ListeNoireReponse> {
    return this.request<ListeNoireReponse>("POST", "/dellistenoire", {
      query: {
        keyid: this.keyed(params.keyid),
        delListeNoire: params.delListeNoire,
        num: params.num,
      },
      options,
    });
  }

  /** `POST /getlistenoire` — blacklist as a zipped CSV file. */
  async getListeNoire(params: GetListeNoireParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("POST", "/getlistenoire", {
      query: { keyid: this.keyed(params.keyid), getListeNoire: params.getListeNoire },
      responseType: "text",
      options,
    });
  }

  /** `POST /hlr` — HLR lookup for a list of numbers. */
  async getHlr(body: HlrRequest, options: RequestOptions = {}): Promise<HlrReponse> {
    return this.request<HlrReponse>("POST", "/hlr", { body, options });
  }

  /** `POST /repertoire` — create a directory. */
  async repertoireCrea(
    body: RepertoireCreateRequest,
    options: RequestOptions = {}
  ): Promise<RepertoireCreateReponse> {
    return this.request<RepertoireCreateReponse>("POST", "/repertoire", { body, options });
  }

  /** `PUT /repertoire` — add or remove numbers in a directory. */
  async repertoire(
    body: RepertoireModifRequest,
    options: RequestOptions = {}
  ): Promise<RepertoireModifReponse> {
    return this.request<RepertoireModifReponse>("PUT", "/repertoire", { body, options });
  }

  /** `POST /setlistenoire` — add a number to the blacklist. */
  async setListeNoire(
    params: SetListeNoireParams,
    options: RequestOptions = {}
  ): Promise<ListeNoireReponse> {
    return this.request<ListeNoireReponse>("POST", "/setlistenoire", {
      query: {
        keyid: this.keyed(params.keyid),
        setlisteNoire: params.setlisteNoire,
        num: params.num,
      },
      options,
    });
  }

  /** `POST /shortlink` — create a short link. */
  async addShortlink(
    body: ShortlinkRequest,
    options: RequestOptions = {}
  ): Promise<ShortlinkResponse> {
    return this.request<ShortlinkResponse>("POST", "/shortlink", { body, options });
  }

  /** `POST /sms` — send one SMS to a single recipient. */
  async sendSms(body: SmsUniqueRequest, options: RequestOptions = {}): Promise<SmsReponse> {
    return this.request<SmsReponse>("POST", "/sms", { body, options });
  }

  /** `POST /smsmulti` — send SMS to one or more recipients. */
  async sendSmsMulti(body: SmsRequest, options: RequestOptions = {}): Promise<SmsReponse> {
    return this.request<SmsReponse>("POST", "/smsmulti", { body, options });
  }

  /** `POST /subaccount` — create a sub-account. */
  async subaccountAdd(
    body: SubaccountAddRequest,
    options: RequestOptions = {}
  ): Promise<SubaccountAddResponse> {
    return this.request<SubaccountAddResponse>("POST", "/subaccount", { body, options });
  }

  /** `PUT /subaccount` — edit a sub-account. */
  async subaccountEdit(
    body: SubaccountEditRequest,
    options: RequestOptions = {}
  ): Promise<SubaccountResponse> {
    return this.request<SubaccountResponse>("PUT", "/subaccount", { body, options });
  }

  private keyed(keyid: string | undefined): string {
    const value = keyid ?? this.keyid;
    if (!value) {
      throw new Error("Missing required keyid");
    }
    return value;
  }

  private async request<T>(method: string, path: string, init: RequestInit2): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const options = init.options ?? {};
    const responseType = init.responseType ?? "json";
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          if (responseType === "text") {
            return text as T;
          }
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
