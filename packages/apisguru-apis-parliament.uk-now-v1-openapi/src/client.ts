/**
 * Zero-dependency TypeScript SDK for the UK Parliament Annunciator content API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type AnnunciatorMessageType = "CommonsMain" | "LordsMain";

export type ContentStyle =
  | "DividerSolid"
  | "EmptyLine"
  | "Member"
  | "Footer"
  | "AnsweringBody"
  | "WestminsterHallInfo"
  | "GrandCommitteeInfo"
  | "DividerDotted"
  | "DividerDashed"
  | "Division"
  | "Text150"
  | "Text140"
  | "Text130"
  | "Text120"
  | "Text110"
  | "Text100"
  | "Text90"
  | "Text80"
  | "Text70";

export type ContentType = "Generic" | "Member" | "OralQuestionTime" | "AnsweringBody" | "Bill";

export type HorizontalAlignment = "Left" | "Right" | "Centre";

export type VerticalAlignment = "Top" | "Middle" | "Bottom";

export type ScrollingMessageAlertType =
  | "Standard"
  | "SecondaryChamber"
  | "Alert"
  | "SecurityNormal"
  | "SecurityHigh";

export type SlideType =
  | "Debate"
  | "Division"
  | "OralQuestionTime"
  | "UrgentQuestion"
  | "Statement"
  | "Prayers"
  | "HouseRisen"
  | "Generic"
  | "NotSitting"
  | "PrimeMinistersQuestions"
  | "PointsOfOrder"
  | "BlankSlide";

export type Sounds = "NewSlide" | "DivisionBell" | "Alert" | "GenericBeep";

export interface HouseMembershipViewModel {
  membershipFrom?: string | null;
}

export interface PartyViewModel {
  backgroundColour?: string | null;
  id?: number;
  name?: string | null;
}

export interface MemberViewModel {
  id?: number;
  latestHouseMembership?: HouseMembershipViewModel;
  latestParty?: PartyViewModel;
  nameAddressAs?: string | null;
  nameDisplayAs?: string | null;
  nameFullTitle?: string | null;
  nameListAs?: string | null;
  thumbnailUrl?: string | null;
}

export interface LineViewModel {
  content?: string | null;
  contentAdditionalJson?: string | null;
  contentType?: ContentType;
  contentUrl?: string | null;
  displayOrder?: number;
  forceCapitalisation?: boolean;
  horizontalAlignment?: HorizontalAlignment;
  member?: MemberViewModel;
  style?: ContentStyle;
  verticalAlignment?: VerticalAlignment;
}

export interface SlideViewModel {
  carouselDisplaySeconds?: number | null;
  carouselOrder?: number | null;
  id?: number;
  lines?: LineViewModel[] | null;
  slideTime?: string | null;
  soundToPlay?: Sounds;
  speakerTime?: string | null;
  type?: SlideType;
}

export interface ScrollingMessageViewModel {
  alertType?: ScrollingMessageAlertType;
  content?: string | null;
  displayFrom?: string;
  displayTo?: string | null;
  id?: number;
  verticalAlignment?: VerticalAlignment;
}

export interface MessageViewModel {
  annunciatorDisabled?: boolean;
  annunciatorType?: AnnunciatorMessageType;
  id?: number;
  isSecurityOverride?: boolean;
  publishTime?: string;
  scrollingMessages?: ScrollingMessageViewModel[] | null;
  showCommonsBell?: boolean;
  showLordsBell?: boolean;
  slides?: SlideViewModel[] | null;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface GetCurrentMessageParams {
  /** Annunciator whose current message should be returned. */
  annunciator: AnnunciatorMessageType;
}

export interface GetMessageAfterDateParams {
  /** Annunciator whose latest message should be returned. */
  annunciator: AnnunciatorMessageType;
  /** ISO-8601 date-time; the most recent message after this instant is returned. */
  date: string;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/api/Message/message/{annunciator}/current",
    operationId: "get_api_Message_message_annunciator_current",
  },
  {
    method: "GET",
    path: "/api/Message/message/{annunciator}/{date}",
    operationId: "get_api_Message_message_annunciator_date",
  },
];

export const DEFAULT_BASE_URL = "https://now-api.parliament.uk";

const ANNUNCIATORS: ReadonlySet<string> = new Set(["CommonsMain", "LordsMain"]);

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = resolveBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || rel.includes("\\")) {
    throw new Error(`Unsafe request path: ${rel}`);
  }
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function validateAnnunciator(annunciator: string): AnnunciatorMessageType {
  if (!ANNUNCIATORS.has(annunciator)) {
    throw new Error(`Unsupported annunciator: ${annunciator}`);
  }
  return annunciator as AnnunciatorMessageType;
}

function validateDate(date: string): string {
  if (!date || Number.isNaN(Date.parse(date))) {
    throw new Error(`Invalid date-time: ${date}`);
  }
  return encodeURIComponent(date);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

export class AnnunciatorClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUSES.has(error.status) && error.status < 500) {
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

  /** Return the current message by annunciator type (GET /api/Message/message/{annunciator}/current). */
  async getCurrentMessage(params: GetCurrentMessageParams): Promise<MessageViewModel> {
    const annunciator = validateAnnunciator(params.annunciator);
    return this.request<MessageViewModel>(
      "GET",
      `/api/Message/message/${encodeURIComponent(annunciator)}/current`
    );
  }

  /** Return the most recent message by annunciator after the given date-time (GET /api/Message/message/{annunciator}/{date}). */
  async getMessageAfterDate(params: GetMessageAfterDateParams): Promise<MessageViewModel> {
    const annunciator = validateAnnunciator(params.annunciator);
    const date = validateDate(params.date);
    return this.request<MessageViewModel>("GET", `/api/Message/message/${encodeURIComponent(annunciator)}/${date}`);
  }
}

export function createClient(options: ClientOptions = {}): AnnunciatorClient {
  return new AnnunciatorClient(options);
}
