/**
 * Zero-dependency TypeScript SDK for the Tisane API (https://api.tisane.ai).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A hypernym entry is a tuple of family id, level and definition. */
export type HypernymEntry = readonly [number, number, string];

export interface FeatureValue {
  readonly index: number;
  readonly value: string;
  readonly type?: string;
}

export interface InflectedForm {
  readonly features?: readonly FeatureValue[];
  readonly isLemma?: boolean;
  readonly text?: string;
}

export interface FamilyDetails {
  readonly definition?: string;
  readonly description?: string;
  readonly hypernyms?: readonly (readonly number[])[];
  readonly permId?: string;
  readonly requestId?: string;
  readonly wikidata?: string;
  readonly wordnet30?: string;
}

export interface SenseFamily {
  readonly Key?: number;
  readonly Value?: Record<string, unknown>;
  readonly definition?: string;
}

export interface WordSense {
  readonly families?: readonly SenseFamily[];
  readonly features?: readonly FeatureValue[];
  readonly frequency?: number;
  readonly isLemma?: boolean;
  readonly legacyMapId?: number;
  readonly lemma?: string;
  readonly lexemeId?: number;
}

export interface ClientOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface HypernymQuery {
  family: string;
  maxLevel: string;
}

export interface InflectionQuery {
  language: string;
  lexeme: string;
  family: string;
}

export interface FamilyQuery {
  id: string;
}

export interface SenseQuery {
  language: string;
  word: string;
}

export interface FeatureValueQuery {
  language: string;
  type: string;
  description: string;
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
  { method: "GET", path: "/hypernyms", operationId: "listHypernyms" },
  { method: "GET", path: "/hyponyms", operationId: "listHyponyms" },
  { method: "GET", path: "/inflections", operationId: "listInflectedForms" },
  { method: "GET", path: "/lm/family", operationId: "getFamilyDetails" },
  { method: "GET", path: "/senses", operationId: "listWordSenses" },
  { method: "GET", path: "/values", operationId: "listFeatureValues" },
];

const DEFAULT_BASE_URL = "https://api.tisane.ai";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function resolveBase(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string>): string {
  const base = resolveBase(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value.length > 0) url.searchParams.set(key, value);
  }
  return url.toString();
}

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TisaneClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey ?? "";
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(method: string, path: string, query: Record<string, string>, apiKey?: string): Promise<string> {
    const key = sanitizeHeader(apiKey ?? this.apiKey);
    if (key.length === 0) throw new Error("apiKey is required");
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeader(value));
      }
      headers.set(API_KEY_HEADER, key);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return text;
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
        throw new ApiError(`HTTP ${response.status}`, response.status, text);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) throw error;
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

  private async json<T>(path: string, query: Record<string, string>): Promise<T> {
    const text = await this.send("GET", path, query);
    if (text.length === 0) return [] as unknown as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  /** Lists all hypernyms related to a family (GET /hypernyms). */
  async listHypernyms(query: HypernymQuery): Promise<HypernymEntry[]> {
    return this.json<HypernymEntry[]>("/hypernyms", {
      family: requireValue("family", query.family),
      maxLevel: requireValue("maxLevel", query.maxLevel),
    });
  }

  /** Lists all hyponyms related to a family (GET /hyponyms). */
  async listHyponyms(query: HypernymQuery): Promise<string> {
    return this.send("GET", "/hyponyms", {
      family: requireValue("family", query.family),
      maxLevel: requireValue("maxLevel", query.maxLevel),
    });
  }

  /** Lists inflected forms of a lexeme (GET /inflections). */
  async listInflectedForms(query: InflectionQuery): Promise<InflectedForm[]> {
    return this.json<InflectedForm[]>("/inflections", {
      language: requireValue("language", query.language),
      lexeme: requireValue("lexeme", query.lexeme),
      family: requireValue("family", query.family),
    });
  }

  /** Fetches metadata for a family from the language models (GET /lm/family). */
  async getFamilyDetails(query: FamilyQuery): Promise<FamilyDetails> {
    return this.json<FamilyDetails>("/lm/family", { id: requireValue("id", query.id) });
  }

  /** Fetches all senses related to a word (GET /senses). */
  async listWordSenses(query: SenseQuery): Promise<WordSense[]> {
    return this.json<WordSense[]>("/senses", {
      language: requireValue("language", query.language),
      word: requireValue("word", query.word),
    });
  }

  /** Lists feature values for a category of features (GET /values). */
  async listFeatureValues(query: FeatureValueQuery): Promise<string[]> {
    return this.json<string[]>("/values", {
      language: requireValue("language", query.language),
      type: requireValue("type", query.type),
      description: requireValue("description", query.description),
    });
  }
}

export function createClient(options: ClientOptions = {}): TisaneClient {
  return new TisaneClient(options);
}
