/**
 * Zero-dependency TypeScript SDK for the GoToTraining API
 * (`apisguru-apis-getgo.com-gototraining-1.0.0-swagger`).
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
  { method: "GET", path: "/accounts/{accountKey}/organizers", operationId: "getAllOrganisers" },
  { method: "GET", path: "/organizers/{organizerKey}/trainings", operationId: "getAllTrainings" },
  { method: "POST", path: "/organizers/{organizerKey}/trainings", operationId: "scheduleTraining" },
  { method: "DELETE", path: "/organizers/{organizerKey}/trainings/{trainingKey}", operationId: "cancelTraining" },
  { method: "GET", path: "/organizers/{organizerKey}/trainings/{trainingKey}", operationId: "getTraining" },
  { method: "GET", path: "/organizers/{organizerKey}/trainings/{trainingKey}/manageUrl", operationId: "getManageTrainingURL" },
  { method: "PUT", path: "/organizers/{organizerKey}/trainings/{trainingKey}/nameDescription", operationId: "updateTrainingNameDescription" },
  { method: "GET", path: "/organizers/{organizerKey}/trainings/{trainingKey}/organizers", operationId: "getOrganisersForTraining" },
  { method: "PUT", path: "/organizers/{organizerKey}/trainings/{trainingKey}/organizers", operationId: "updateOrganisersForTraining" },
  { method: "GET", path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants", operationId: "getRegistrants" },
  { method: "POST", path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants", operationId: "registerForTraining" },
  { method: "DELETE", path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}", operationId: "cancelRegistration" },
  { method: "GET", path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}", operationId: "getRegistrant" },
  { method: "PUT", path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrationSettings", operationId: "updateRegistrationSettingsForTraining" },
  { method: "GET", path: "/organizers/{organizerKey}/trainings/{trainingKey}/startUrl", operationId: "getStartUrl" },
  { method: "PUT", path: "/organizers/{organizerKey}/trainings/{trainingKey}/times", operationId: "updateTrainingTimes" },
  { method: "POST", path: "/reports/organizers/{organizerKey}/sessions", operationId: "getSessionDetailsForDateRange" },
  { method: "GET", path: "/reports/organizers/{organizerKey}/sessions/{sessionKey}/attendees", operationId: "getAttendanceDetails" },
  { method: "GET", path: "/reports/organizers/{organizerKey}/trainings/{trainingKey}", operationId: "getSessionDetailsForTraining" },
  { method: "GET", path: "/trainings/{trainingKey}/recordings", operationId: "getRecordingsForTraining" },
  { method: "GET", path: "/trainings/{trainingKey}/recordings/{recordingId}", operationId: "getRecordingDownloadById" },
  { method: "GET", path: "/trainings/{trainingKey}/start", operationId: "startTraining" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes the times the attendee joined and left a part of a training session. */
export interface Attendance {
  readonly joinTime: string;
  readonly leaveTime: string;
  readonly timeInPartOfSession: number;
}

/** Describes an attendee of a training session. */
export interface Attendee {
  readonly givenName: string;
  readonly surname: string;
  readonly email: string;
  readonly timeInSession: number;
  readonly inSessionTimes: readonly Attendance[];
}

/** A pair of DateTime values forming an interval. */
export interface DateTimeRange {
  readonly startDate: string;
  readonly endDate: string;
}

/** Host URL that can be used to start a training. */
export interface HostUrl {
  readonly hostURL: string;
}

/** Number of parties notified of a change to a training session times. */
export interface NotifiedParties {
  readonly notifiedRegistrants: number;
  readonly notifiedTrainers: number;
}

/** Describes a training organizer. */
export interface Organizer {
  readonly organizerKey: string;
  readonly email: string;
  readonly givenName: string;
  readonly surname: string;
}

/** Describes an online recording of a training. */
export interface Recording {
  readonly recordingId: number;
  readonly name: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly description?: string;
  readonly downloadUrl?: string;
  readonly registrationUrl?: string;
}

/** Contains a list of recordings for the training. */
export interface RecordingsListForTraining {
  readonly trainingKey: number;
  readonly recordingList: readonly Recording[];
}

/** Describes a training registrant. */
export interface Registrant {
  readonly email: string;
  readonly givenName: string;
  readonly surname: string;
  readonly status: "WAITING" | "APPROVED" | "DENIED";
  readonly registrationDate: string;
  readonly joinUrl: string;
  readonly confirmationUrl: string;
  readonly registrantKey: string;
}

/** Describes a newly created training registrant. */
export interface RegistrantCreated {
  readonly joinUrl: string;
  readonly confirmationUrl: string;
  readonly registrantKey: string;
}

/** Details required to make a new training registration. */
export interface RegistrantReqCreate {
  readonly email: string;
  readonly givenName: string;
  readonly surname: string;
}

/** Training settings: web registration availability and confirmation emails. */
export interface RegistrationSettings {
  readonly disableConfirmationEmail: boolean;
  readonly disableWebRegistration: boolean;
}

/** Describes a completed training session. */
export interface Session {
  readonly sessionKey: string;
  readonly trainingName: string;
  readonly sessionStartTime: string;
  readonly sessionEndTime: string;
  readonly attendanceCount: number;
  readonly duration: number;
  readonly organizers: readonly Organizer[];
}

/** Describes a scheduled training. */
export interface Training {
  readonly trainingId: string;
  readonly name: string;
  readonly description: string;
  readonly timeZone: string;
  readonly times: readonly DateTimeRange[];
  readonly organizers: readonly Organizer[];
  readonly registrationSettings: RegistrationSettings;
  readonly trainingKey: string;
}

/** Details required to update a training's name and description. */
export interface TrainingNameDescription {
  readonly name: string;
  readonly description?: string;
}

/** Details required to update the list of organizers for a training. */
export interface TrainingOrganizers {
  readonly organizers: readonly number[];
  readonly notifyOrganizers?: boolean;
}

/** Describes the details used to create a new training. */
export interface TrainingReqCreate {
  readonly name: string;
  readonly timeZone: string;
  readonly times: readonly DateTimeRange[];
  readonly description?: string;
  readonly organizers?: readonly number[];
  readonly registrationSettings?: RegistrationSettings;
}

/** Details required to update the session times of a training. */
export interface TrainingTimes {
  readonly timeZone: string;
  readonly times: readonly DateTimeRange[];
  readonly notifyRegistrants?: boolean;
  readonly notifyTrainers?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent in the `Authorization` header. */
  accessToken?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.getgo.com/G2T/rest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_full, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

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

/**
 * Typed client for the GoToTraining API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const trainings = await client.getAllTrainings(organizerKey);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /accounts/{accountKey}/organizers` */
  async getAllOrganisers(accountKey: number, options: RequestOptions = {}): Promise<Organizer[]> {
    return this.request<Organizer[]>("GET", fillPath("/accounts/{accountKey}/organizers", { accountKey }), {}, options);
  }

  /** `GET /organizers/{organizerKey}/trainings` */
  async getAllTrainings(organizerKey: number, options: RequestOptions = {}): Promise<Training[]> {
    return this.request<Training[]>("GET", fillPath("/organizers/{organizerKey}/trainings", { organizerKey }), {}, options);
  }

  /** `POST /organizers/{organizerKey}/trainings` */
  async scheduleTraining(organizerKey: number, body: TrainingReqCreate, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("POST", fillPath("/organizers/{organizerKey}/trainings", { organizerKey }), {}, options, body);
  }

  /** `DELETE /organizers/{organizerKey}/trainings/{trainingKey}` */
  async cancelTraining(organizerKey: number, trainingKey: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}", { organizerKey, trainingKey }),
      {},
      options
    );
  }

  /** `GET /organizers/{organizerKey}/trainings/{trainingKey}` */
  async getTraining(organizerKey: number, trainingKey: number, options: RequestOptions = {}): Promise<Training> {
    return this.request<Training>(
      "GET",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}", { organizerKey, trainingKey }),
      {},
      options
    );
  }

  /** `GET /organizers/{organizerKey}/trainings/{trainingKey}/manageUrl` */
  async getManageTrainingUrl(organizerKey: number, trainingKey: number, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/manageUrl", { organizerKey, trainingKey }),
      {},
      options
    );
  }

  /** `PUT /organizers/{organizerKey}/trainings/{trainingKey}/nameDescription` */
  async updateTrainingNameDescription(
    organizerKey: number,
    trainingKey: number,
    body: TrainingNameDescription,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/nameDescription", { organizerKey, trainingKey }),
      {},
      options,
      body
    );
  }

  /** `GET /organizers/{organizerKey}/trainings/{trainingKey}/organizers` */
  async getOrganisersForTraining(organizerKey: number, trainingKey: number, options: RequestOptions = {}): Promise<Organizer[]> {
    return this.request<Organizer[]>(
      "GET",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/organizers", { organizerKey, trainingKey }),
      {},
      options
    );
  }

  /** `PUT /organizers/{organizerKey}/trainings/{trainingKey}/organizers` */
  async updateOrganisersForTraining(
    organizerKey: number,
    trainingKey: number,
    body: TrainingOrganizers,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/organizers", { organizerKey, trainingKey }),
      {},
      options,
      body
    );
  }

  /** `GET /organizers/{organizerKey}/trainings/{trainingKey}/registrants` */
  async getRegistrants(organizerKey: number, trainingKey: number, options: RequestOptions = {}): Promise<Registrant[]> {
    return this.request<Registrant[]>(
      "GET",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/registrants", { organizerKey, trainingKey }),
      {},
      options
    );
  }

  /** `POST /organizers/{organizerKey}/trainings/{trainingKey}/registrants` */
  async registerForTraining(
    organizerKey: number,
    trainingKey: number,
    body: RegistrantReqCreate,
    options: RequestOptions = {}
  ): Promise<RegistrantCreated> {
    return this.request<RegistrantCreated>(
      "POST",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/registrants", { organizerKey, trainingKey }),
      {},
      options,
      body
    );
  }

  /** `DELETE /organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}` */
  async cancelRegistration(
    organizerKey: number,
    trainingKey: number,
    registrantKey: number,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}", {
        organizerKey,
        trainingKey,
        registrantKey,
      }),
      {},
      options
    );
  }

  /** `GET /organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}` */
  async getRegistrant(
    organizerKey: number,
    trainingKey: number,
    registrantKey: number,
    options: RequestOptions = {}
  ): Promise<Registrant> {
    return this.request<Registrant>(
      "GET",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}", {
        organizerKey,
        trainingKey,
        registrantKey,
      }),
      {},
      options
    );
  }

  /** `PUT /organizers/{organizerKey}/trainings/{trainingKey}/registrationSettings` */
  async updateRegistrationSettingsForTraining(
    organizerKey: number,
    trainingKey: number,
    body: RegistrationSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/registrationSettings", { organizerKey, trainingKey }),
      {},
      options,
      body
    );
  }

  /** `GET /organizers/{organizerKey}/trainings/{trainingKey}/startUrl` */
  async getStartUrl(organizerKey: number, trainingKey: number, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/startUrl", { organizerKey, trainingKey }),
      {},
      options
    );
  }

  /** `PUT /organizers/{organizerKey}/trainings/{trainingKey}/times` */
  async updateTrainingTimes(
    organizerKey: number,
    trainingKey: number,
    body: TrainingTimes,
    options: RequestOptions = {}
  ): Promise<NotifiedParties> {
    return this.request<NotifiedParties>(
      "PUT",
      fillPath("/organizers/{organizerKey}/trainings/{trainingKey}/times", { organizerKey, trainingKey }),
      {},
      options,
      body
    );
  }

  /** `POST /reports/organizers/{organizerKey}/sessions` */
  async getSessionDetailsForDateRange(
    organizerKey: number,
    body: DateTimeRange,
    options: RequestOptions = {}
  ): Promise<Session[]> {
    return this.request<Session[]>(
      "POST",
      fillPath("/reports/organizers/{organizerKey}/sessions", { organizerKey }),
      {},
      options,
      body
    );
  }

  /** `GET /reports/organizers/{organizerKey}/sessions/{sessionKey}/attendees` */
  async getAttendanceDetails(organizerKey: number, sessionKey: number, options: RequestOptions = {}): Promise<Attendee[]> {
    return this.request<Attendee[]>(
      "GET",
      fillPath("/reports/organizers/{organizerKey}/sessions/{sessionKey}/attendees", { organizerKey, sessionKey }),
      {},
      options
    );
  }

  /** `GET /reports/organizers/{organizerKey}/trainings/{trainingKey}` */
  async getSessionDetailsForTraining(organizerKey: number, trainingKey: number, options: RequestOptions = {}): Promise<Session[]> {
    return this.request<Session[]>(
      "GET",
      fillPath("/reports/organizers/{organizerKey}/trainings/{trainingKey}", { organizerKey, trainingKey }),
      {},
      options
    );
  }

  /** `GET /trainings/{trainingKey}/recordings` */
  async getRecordingsForTraining(trainingKey: number, options: RequestOptions = {}): Promise<RecordingsListForTraining> {
    return this.request<RecordingsListForTraining>(
      "GET",
      fillPath("/trainings/{trainingKey}/recordings", { trainingKey }),
      {},
      options
    );
  }

  /** `GET /trainings/{trainingKey}/recordings/{recordingId}` */
  async getRecordingDownloadById(trainingKey: number, recordingId: number, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      fillPath("/trainings/{trainingKey}/recordings/{recordingId}", { trainingKey, recordingId }),
      {},
      options,
      undefined,
      302
    );
  }

  /** `GET /trainings/{trainingKey}/start` */
  async startTraining(trainingKey: number, options: RequestOptions = {}): Promise<HostUrl> {
    return this.request<HostUrl>("GET", fillPath("/trainings/{trainingKey}/start", { trainingKey }), {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    acceptStatus?: number
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    for (let attempt = 0; ; attempt += 1) {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.accessToken));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (acceptStatus !== undefined && response.status === acceptStatus) {
          const redirected: unknown = response.headers.get("Location") ?? parsed;
          return redirected as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
