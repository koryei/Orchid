/**
 * Zero-dependency TypeScript SDK for the Healthcare.gov content API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The only media type extension accepted by the content API. */
export type MediaTypeExtension = ".json";

export interface Article {
  bite?: string;
  categories?: string[][];
  content?: string;
  date?: string;
  excerpt?: string;
  featured?: boolean;
  id?: string;
  lang?: string;
  layout?: string;
  "meta-description"?: string;
  "meta-title"?: string;
  path?: string;
  published?: boolean;
  related?: string[][];
  "seo-keywords"?: string;
  sort?: number;
  tags?: unknown[][];
  title?: string;
  "title-short"?: string;
  topics?: string[][];
  url?: string;
}

/** Shape shared by glossary and question detail pages. */
export interface ContentPage {
  categories?: string[];
  content?: string;
  date?: string;
  excerpt?: string;
  id?: string;
  lang?: string;
  layout?: string;
  path?: string;
  published?: boolean;
  sort?: number;
  tags?: string[];
  title?: string;
  url?: string;
}

export type GlossaryPage = ContentPage;
export type QuestionPage = ContentPage;
export type GlossaryEntry = ContentPage;
export type QuestionEntry = ContentPage;

export interface Page {
  categories?: unknown[];
  content?: string;
  date?: string;
  excerpt?: string;
  experience?: string;
  id?: string;
  lang?: string;
  layout?: string;
  path?: string;
  published?: boolean;
  sort?: number;
  tags?: unknown[];
  title?: string;
  url?: string;
}

export interface BlogPage {
  categories?: string[][];
  content?: string;
  date?: string;
  excerpt?: string;
  id?: string;
  lang?: string;
  layout?: string;
  "meta-description"?: string;
  "meta-title"?: string;
  path?: string;
  published?: boolean;
  "seo-keywords"?: string;
  sort?: number;
  tags?: unknown[][];
  title?: string;
  topics?: string[][];
  url?: string;
}

export interface StatePage {
  categories?: unknown[];
  content?: string;
  date?: string;
  excerpt?: string;
  id?: string;
  lang?: string;
  path?: string;
  sort?: number;
  stateurl?: string;
  tags?: string[][];
  title?: string;
  url?: string;
}

export interface Topic {
  articleorder?: string[][];
  categories?: unknown[];
  content?: string;
  date?: string;
  excerpt?: string;
  id?: string;
  lang?: string;
  layout?: string;
  "meta-description"?: string;
  "meta-title"?: string;
  order?: number;
  path?: string;
  published?: boolean;
  sort?: number;
  tags?: string[][];
  title?: string;
  url?: string;
}

export interface ArticlesList {
  articles?: Article[];
}

export interface BlogList {
  blog?: BlogPage[][];
}

export interface GlossaryList {
  glossary?: GlossaryEntry[];
}

export interface QuestionsList {
  questions?: QuestionEntry[];
}

export interface StatesList {
  states?: StatePage[][];
}

export interface TopicsList {
  topics?: Topic[];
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

export interface RequestOptions {
  mediaTypeExtension?: MediaTypeExtension;
  signal?: AbortSignal;
}

export interface PageRequest extends RequestOptions {
  pageName: string;
}

export interface StateRequest extends RequestOptions {
  stateName: string;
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
  { method: "GET", path: "/api/articles{mediaTypeExtension}", operationId: "getArticles" },
  { method: "GET", path: "/api/blog{mediaTypeExtension}", operationId: "getBlog" },
  { method: "GET", path: "/api/glossary{mediaTypeExtension}", operationId: "getGlossary" },
  { method: "GET", path: "/api/questions{mediaTypeExtension}", operationId: "getQuestions" },
  { method: "GET", path: "/api/states{mediaTypeExtension}", operationId: "getStates" },
  { method: "GET", path: "/api/topics{mediaTypeExtension}", operationId: "getTopics" },
  { method: "GET", path: "/blog/{pageName}{mediaTypeExtension}", operationId: "getBlogPage" },
  { method: "GET", path: "/es/blog/{pageName}{mediaTypeExtension}", operationId: "getSpanishBlogPage" },
  { method: "GET", path: "/es/glossary/{pageName}{mediaTypeExtension}", operationId: "getSpanishGlossaryPage" },
  { method: "GET", path: "/es/question/{pageName}{mediaTypeExtension}", operationId: "getSpanishQuestionPage" },
  { method: "GET", path: "/es/{pageName}{mediaTypeExtension}", operationId: "getSpanishPage" },
  { method: "GET", path: "/es/{stateName}{mediaTypeExtension}", operationId: "getSpanishStatePage" },
  { method: "GET", path: "/glossary/{pageName}{mediaTypeExtension}", operationId: "getGlossaryPage" },
  { method: "GET", path: "/question/{pageName}{mediaTypeExtension}", operationId: "getQuestionPage" },
  { method: "GET", path: "/{pageName}{mediaTypeExtension}", operationId: "getPage" },
  { method: "GET", path: "/{stateName}{mediaTypeExtension}", operationId: "getStatePage" },
];

const DEFAULT_BASE_URL = "https://www.healthcare.gov";

function encodePathValue(key: string, value: string): string {
  if (/[\\/\r\n]/.test(value) || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string | undefined>): string {
  const filled = template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    return value === undefined ? "" : encodePathValue(key, value);
  });
  return filled.length === 0 ? "/" : filled;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (basePath && !url.pathname.startsWith(`${basePath}/`) && url.pathname !== basePath) {
    throw new Error("URL path escaped the configured base path");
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

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (contentType.includes("json")) {
      throw new SyntaxError("Malformed JSON response");
    }
    return text;
  }
}

export class HealthcareClient {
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

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | undefined>,
    options: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, fillPath(pathTemplate, pathParams));
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          return parseBody(text, response.headers.get("Content-Type") ?? "") as T;
        }
        let body: unknown = text;
        try {
          body = text.length > 0 ? JSON.parse(text) : undefined;
        } catch {
          body = text;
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
        throw new ApiError(`HTTP ${response.status}`, response.status, body);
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
        if (options.signal) options.signal.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** GET /api/articles{mediaTypeExtension} */
  getArticles(options: RequestOptions = {}): Promise<ArticlesList> {
    return this.request<ArticlesList>(
      "GET",
      "/api/articles{mediaTypeExtension}",
      { mediaTypeExtension: options.mediaTypeExtension },
      options
    );
  }

  /** GET /api/blog{mediaTypeExtension} */
  getBlog(options: RequestOptions = {}): Promise<BlogList> {
    return this.request<BlogList>(
      "GET",
      "/api/blog{mediaTypeExtension}",
      { mediaTypeExtension: options.mediaTypeExtension },
      options
    );
  }

  /** GET /api/glossary{mediaTypeExtension} */
  getGlossary(options: RequestOptions = {}): Promise<GlossaryList> {
    return this.request<GlossaryList>(
      "GET",
      "/api/glossary{mediaTypeExtension}",
      { mediaTypeExtension: options.mediaTypeExtension },
      options
    );
  }

  /** GET /api/questions{mediaTypeExtension} */
  getQuestions(options: RequestOptions = {}): Promise<QuestionsList> {
    return this.request<QuestionsList>(
      "GET",
      "/api/questions{mediaTypeExtension}",
      { mediaTypeExtension: options.mediaTypeExtension },
      options
    );
  }

  /** GET /api/states{mediaTypeExtension} */
  getStates(options: RequestOptions = {}): Promise<StatesList> {
    return this.request<StatesList>(
      "GET",
      "/api/states{mediaTypeExtension}",
      { mediaTypeExtension: options.mediaTypeExtension },
      options
    );
  }

  /** GET /api/topics{mediaTypeExtension} */
  getTopics(options: RequestOptions = {}): Promise<TopicsList> {
    return this.request<TopicsList>(
      "GET",
      "/api/topics{mediaTypeExtension}",
      { mediaTypeExtension: options.mediaTypeExtension },
      options
    );
  }

  /** GET /blog/{pageName}{mediaTypeExtension} */
  getBlogPage(params: PageRequest): Promise<BlogPage> {
    return this.request<BlogPage>(
      "GET",
      "/blog/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /es/blog/{pageName}{mediaTypeExtension} */
  getSpanishBlogPage(params: PageRequest): Promise<BlogPage> {
    return this.request<BlogPage>(
      "GET",
      "/es/blog/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /es/glossary/{pageName}{mediaTypeExtension} */
  getSpanishGlossaryPage(params: PageRequest): Promise<GlossaryPage> {
    return this.request<GlossaryPage>(
      "GET",
      "/es/glossary/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /es/question/{pageName}{mediaTypeExtension} */
  getSpanishQuestionPage(params: PageRequest): Promise<QuestionPage> {
    return this.request<QuestionPage>(
      "GET",
      "/es/question/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /es/{pageName}{mediaTypeExtension} */
  getSpanishPage(params: PageRequest): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/es/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /es/{stateName}{mediaTypeExtension} */
  getSpanishStatePage(params: StateRequest): Promise<StatePage> {
    return this.request<StatePage>(
      "GET",
      "/es/{stateName}{mediaTypeExtension}",
      { stateName: params.stateName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /glossary/{pageName}{mediaTypeExtension} */
  getGlossaryPage(params: PageRequest): Promise<GlossaryPage> {
    return this.request<GlossaryPage>(
      "GET",
      "/glossary/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /question/{pageName}{mediaTypeExtension} */
  getQuestionPage(params: PageRequest): Promise<QuestionPage> {
    return this.request<QuestionPage>(
      "GET",
      "/question/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /{pageName}{mediaTypeExtension} */
  getPage(params: PageRequest): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/{pageName}{mediaTypeExtension}",
      { pageName: params.pageName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }

  /** GET /{stateName}{mediaTypeExtension} */
  getStatePage(params: StateRequest): Promise<StatePage> {
    return this.request<StatePage>(
      "GET",
      "/{stateName}{mediaTypeExtension}",
      { stateName: params.stateName, mediaTypeExtension: params.mediaTypeExtension },
      params
    );
  }
}

export function createClient(options: ClientOptions = {}): HealthcareClient {
  return new HealthcareClient(options);
}
