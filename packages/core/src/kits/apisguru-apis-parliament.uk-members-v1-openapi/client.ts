/**
 * Table-driven SDK client for the UK Parliament Members API.
 *
 * One generic request engine performs every call; each operation is a row of
 * the route table. Only Web Standards are used: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */
import { ApiError } from "./errors";
import { defineOperations } from "./operations";
import type {
  AccessToken,
  BrowseLocationParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  GetMemberParams,
  LordsInterestsRegisterParams,
  LordsInterestsStaffParams,
  MemberHistoryParams,
  MemberVotingParams,
  PagedParams,
  PortraitParams,
  PostFiltersParams,
  ReferenceParams,
  RegisteredInterestsParams,
  RequestOptions,
  SearchConstituenciesParams,
  SearchHistoricalMembersParams,
  SearchMembersParams,
  SpokespersonsParams,
} from "./params";
import type {
  AnsweringBody,
  Constituency,
  ElectionResult,
  GenericReferenceData,
  GovernmentDepartment,
  GovernmentOppositionPost,
  House,
  Item,
  Location,
  MemberHistory,
  MemberItem,
  Party,
  PartySeatCount,
  SearchResult,
  StringItem,
} from "./models";
import {
  SECRET_HEADER_KEY,
  hasControl,
  queryKey,
  redactSecrets,
  redactValue,
  sanitizeHeader,
  scalar,
  stripDangerousKeys,
} from "./security";

export { ApiError };

const DEFAULT_BASE_URL = "https://members-api.parliament.uk";
const RETRYABLE = [429, 502, 503, 504];
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const TOKEN_TTL_MS = 30_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(input: string, ok: boolean): unknown {
  if (input.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, input);
    }
    return input;
  }
  return stripDangerousKeys(parsed);
}

/**
 * Typed surface of the client: every OpenAPI operation as a method.
 * Implementations are generated from the route table at load time.
 */
export interface OrchidClient {
  browseLocation(params: BrowseLocationParams, options?: RequestOptions): Promise<Item<Location>>;
  searchConstituencies(
    params?: SearchConstituenciesParams,
    options?: RequestOptions
  ): Promise<SearchResult<Item<Constituency>>>;
  getConstituency(id: number, options?: RequestOptions): Promise<Item<Constituency>>;
  getConstituencyLatestElectionResult(id: number, options?: RequestOptions): Promise<Item<ElectionResult>>;
  getConstituencyElectionResult(
    id: number,
    electionId: number,
    options?: RequestOptions
  ): Promise<Item<ElectionResult>>;
  listConstituencyElectionResults(
    id: number,
    options?: RequestOptions
  ): Promise<Item<readonly ElectionResult[] | null>>;
  getConstituencyGeometry(id: number, options?: RequestOptions): Promise<StringItem>;
  listConstituencyRepresentations(id: number, options?: RequestOptions): Promise<Item<readonly unknown[] | null>>;
  getConstituencySynopsis(id: number, options?: RequestOptions): Promise<StringItem>;
  searchLordsInterestsRegister(
    params?: LordsInterestsRegisterParams,
    options?: RequestOptions
  ): Promise<SearchResult<unknown>>;
  searchLordsInterestsStaff(
    params?: LordsInterestsStaffParams,
    options?: RequestOptions
  ): Promise<SearchResult<unknown>>;
  getMemberHistory(params?: MemberHistoryParams, options?: RequestOptions): Promise<readonly Item<MemberHistory>[]>;
  searchMembers(params?: SearchMembersParams, options?: RequestOptions): Promise<SearchResult<MemberItem>>;
  searchHistoricalMembers(
    params?: SearchHistoricalMembersParams,
    options?: RequestOptions
  ): Promise<SearchResult<MemberItem>>;
  getMember(id: number, params?: GetMemberParams, options?: RequestOptions): Promise<MemberItem>;
  getMemberBiography(id: number, options?: RequestOptions): Promise<Item<unknown>>;
  getMemberContact(id: number, options?: RequestOptions): Promise<Item<readonly unknown[] | null>>;
  getMemberContributionSummary(
    id: number,
    params?: PagedParams,
    options?: RequestOptions
  ): Promise<SearchResult<unknown>>;
  getMemberEarlyDayMotions(id: number, params?: PagedParams, options?: RequestOptions): Promise<SearchResult<unknown>>;
  getMemberExperience(id: number, options?: RequestOptions): Promise<Item<readonly unknown[] | null>>;
  getMemberFocus(id: number, options?: RequestOptions): Promise<Item<readonly unknown[] | null>>;
  getMemberLatestElectionResult(id: number, options?: RequestOptions): Promise<Item<ElectionResult>>;
  getMemberPortrait(id: number, params?: PortraitParams, options?: RequestOptions): Promise<Response>;
  getMemberPortraitUrl(id: number, options?: RequestOptions): Promise<StringItem>;
  getMemberRegisteredInterests(
    id: number,
    params?: RegisteredInterestsParams,
    options?: RequestOptions
  ): Promise<Item<readonly unknown[] | null>>;
  getMemberStaff(id: number, options?: RequestOptions): Promise<Item<readonly unknown[] | null>>;
  getMemberSynopsis(id: number, options?: RequestOptions): Promise<StringItem>;
  getMemberThumbnail(id: number, options?: RequestOptions): Promise<Response>;
  getMemberThumbnailUrl(id: number, options?: RequestOptions): Promise<StringItem>;
  getMemberVoting(id: number, params: MemberVotingParams, options?: RequestOptions): Promise<SearchResult<unknown>>;
  getMemberWrittenQuestions(
    id: number,
    params?: PagedParams,
    options?: RequestOptions
  ): Promise<SearchResult<unknown>>;
  getActiveParties(house: House, options?: RequestOptions): Promise<SearchResult<Item<Party>>>;
  getLordsByType(forDate: string | Date, options?: RequestOptions): Promise<SearchResult<unknown>>;
  getStateOfTheParties(
    house: House,
    forDate: string | Date,
    options?: RequestOptions
  ): Promise<SearchResult<Item<PartySeatCount>>>;
  listDepartmentsByType(type: number, options?: RequestOptions): Promise<readonly GovernmentDepartment[]>;
  listGovernmentPosts(
    params?: PostFiltersParams,
    options?: RequestOptions
  ): Promise<readonly Item<GovernmentOppositionPost>[]>;
  listOppositionPosts(
    params?: PostFiltersParams,
    options?: RequestOptions
  ): Promise<readonly Item<GovernmentOppositionPost>[]>;
  listSpeakerAndDeputies(forDate: string | Date, options?: RequestOptions): Promise<readonly MemberItem[]>;
  listSpokespersons(
    params?: SpokespersonsParams,
    options?: RequestOptions
  ): Promise<readonly Item<GovernmentOppositionPost>[]>;
  listAnsweringBodies(params?: ReferenceParams, options?: RequestOptions): Promise<readonly AnsweringBody[]>;
  listReferenceDepartments(
    params?: ReferenceParams,
    options?: RequestOptions
  ): Promise<readonly GovernmentDepartment[]>;
  getDepartmentLogo(id: number, options?: RequestOptions): Promise<Response>;
  listPolicyInterests(options?: RequestOptions): Promise<readonly GenericReferenceData[]>;
}

/** Typed client for the UK Parliament Members API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;
  private readonly accessToken: AccessToken | undefined;
  private readonly maxResponseBytes: number;
  private tokenCache: { value: string; expiresAt: number } | null = null;
  private tokenInflight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.trimmedBase()).origin;
    if (options.allowedOrigin !== undefined && new URL(options.allowedOrigin).origin !== this.origin) {
      throw new Error("allowedOrigin must match the configured baseUrl origin");
    }
    this.headers = { ...(options.headers ?? {}) };
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeader(name, value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.accessToken = options.accessToken;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_RESPONSE_BYTES;
  }

  private trimmedBase(): string {
    return this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, unknown> = {}): URL {
    if (hasControl(path)) {
      throw new Error("Invalid characters in request path");
    }
    const base = this.trimmedBase();
    const normalized = path.replace(/\\/g, "/");
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(normalized) || normalized.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = normalized.startsWith("/") ? normalized : `/${normalized}`;
    if (relative.startsWith("/\\") || /^\/\/(?:[^/])/.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = new URL(base).pathname.replace(/\/$/, "");
    if (basePath.length > 0 && !url.pathname.startsWith(basePath)) {
      throw new Error("URL escapes the configured base path (SSRF blocked)");
    }
    for (const [rawKey, entry] of Object.entries(query)) {
      const key = queryKey(rawKey);
      if (entry === undefined || entry === null || entry === "") {
        continue;
      }
      if (Array.isArray(entry)) {
        for (const item of entry) {
          url.searchParams.append(key, scalar(item));
        }
        continue;
      }
      url.searchParams.set(key, scalar(entry));
    }
    return url;
  }

  /** Resolve the bearer token with a single-flight refresh (no duplicate refreshes). */
  private async resolveToken(): Promise<string | null> {
    const source = this.accessToken;
    if (source === undefined) {
      return null;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.tokenCache !== null && this.tokenCache.expiresAt > Date.now()) {
      return this.tokenCache.value;
    }
    if (this.tokenInflight !== null) {
      return this.tokenInflight;
    }
    const pending = (async (): Promise<string> => {
      const value = await (typeof source === "function" ? source() : source.getToken());
      if (typeof value !== "string" || value.length === 0 || hasControl(value)) {
        throw new Error("Invalid access token");
      }
      this.tokenCache = { value, expiresAt: Date.now() + TOKEN_TTL_MS };
      return value;
    })();
    this.tokenInflight = pending;
    try {
      return await pending;
    } finally {
      this.tokenInflight = null;
    }
  }

  private async buildHeaders(): Promise<Headers> {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(...sanitizeHeader(name, value));
    }
    headers.set("Accept", "application/json");
    const token = await this.resolveToken();
    if (token !== null) {
      headers.set(...sanitizeHeader("Authorization", `Bearer ${token}`));
    }
    return headers;
  }

  private secrets(): readonly string[] {
    const found: string[] = [];
    if (typeof this.accessToken === "string") {
      found.push(this.accessToken);
    }
    if (this.tokenCache !== null) {
      found.push(this.tokenCache.value);
    }
    for (const [name, value] of Object.entries(this.headers)) {
      if (SECRET_HEADER_KEY.test(name)) {
        found.push(value.replace(/^(?:Bearer|Basic)\s+/i, ""));
      }
    }
    return found;
  }

  private redactError(error: unknown): unknown {
    const secrets = this.secrets();
    if (error instanceof ApiError) {
      return new ApiError(redactSecrets(error.message, secrets), error.status, redactValue(error.body, secrets));
    }
    if (error instanceof Error) {
      const safe = new Error(redactSecrets(error.message, secrets));
      safe.name = error.name;
      return safe;
    }
    return error;
  }

  private async readLimited(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    const body = await response.text();
    if (body.length > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return body;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Dispatch one operation: parsed JSON, or the raw response when `raw` is set. */
  request(
    path: string,
    options: RequestOptions = {},
    query: Record<string, unknown> = {},
    raw = false
  ): Promise<unknown> {
    const pending = this.send(path, options, query);
    return raw ? pending : pending.then(async (response) => parseBody(await this.readLimited(response), true));
  }

  private async send(path: string, options: RequestOptions, query: Record<string, unknown>): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.buildHeaders();
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const parsed = parseBody(await this.readLimited(response), false);
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw this.redactError(error);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.redactError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: GET ${path}`);
  }
}

defineOperations(OrchidClient);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export type { EndpointSpec };
