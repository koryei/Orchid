/**
 * Zero-dependency TypeScript SDK for the Randommer API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type NameType = "firstname" | "surname" | "fullname";
export type IdType = "VAT" | "SSN";
export type LoremType = "normal" | "business";
export type TextType = "paragraphs" | "words";
export type TextActionType = "Transform" | "Replace";
export type CaseType = "LowerCase" | "UpperCase" | "SentenceCase" | "TitleCase";

export interface NumberValidation {
  country: string;
  number: string;
}

export interface TextDto {
  text?: string | null;
}

export interface CardParams {
  type?: string;
}

export interface CryptoAddressParams {
  cryptoType?: string;
}

export interface IbanParams {
  countryCode: string;
}

export interface VatValidatorParams {
  country: string;
  vat: string;
}

export interface RandomAddressParams {
  number: number;
  culture?: string;
}

export interface NameParams {
  nameType: NameType;
  quantity: number;
}

export interface BrandNameParams {
  startingWords: string;
}

export interface BusinessNameParams {
  number: number;
  cultureCode?: string;
}

export interface SuggestionsParams {
  startingWords: string;
}

export interface PhoneGenerateParams {
  CountryCode: string;
  Quantity: number;
}

export interface PhoneImeiParams {
  Quantity: number;
}

export interface PhoneValidateParams {
  telephone: string;
  CountryCode?: string;
}

export interface SocialNumberValidateParams {
  idType: IdType;
  body: NumberValidation;
}

export interface HumanizeParams {
  body: TextDto;
}

export interface LoremIpsumParams {
  loremType: LoremType;
  type: TextType;
  number: number;
}

export interface PasswordParams {
  length: number;
  hasDigits: boolean;
  hasUppercase: boolean;
  hasSpecial: boolean;
}

export interface ReviewParams {
  product: string;
  quantity: number;
}

export interface TransformParams {
  textActionType: TextActionType;
  caseType?: CaseType;
  find?: string;
  replace?: string;
  body: TextDto;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue;

  constructor(message: string, status: number, body: JsonValue) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/Card", operationId: "get_card" },
  { method: "GET", path: "/api/Card/Types", operationId: "get_card_types" },
  { method: "GET", path: "/api/Finance/Countries", operationId: "get_finance_countries" },
  { method: "GET", path: "/api/Finance/CryptoAddress", operationId: "get_crypto_address" },
  { method: "GET", path: "/api/Finance/CryptoAddress/Types", operationId: "get_crypto_address_types" },
  { method: "GET", path: "/api/Finance/Iban/{countryCode}", operationId: "get_iban_by_country_code" },
  { method: "POST", path: "/api/Finance/Vat/Validator", operationId: "validate_vat_number" },
  { method: "GET", path: "/api/Misc/Cultures", operationId: "get_cultures" },
  { method: "GET", path: "/api/Misc/Random-Address", operationId: "get_random_address" },
  { method: "GET", path: "/api/Name", operationId: "get_name" },
  { method: "POST", path: "/api/Name/BrandName", operationId: "generate_brand_name" },
  { method: "POST", path: "/api/Name/BusinessName", operationId: "get_business_names" },
  { method: "GET", path: "/api/Name/Cultures", operationId: "get_name_cultures" },
  { method: "GET", path: "/api/Name/Suggestions", operationId: "get_name_suggestions" },
  { method: "GET", path: "/api/Phone/Countries", operationId: "get_phone_countries" },
  { method: "GET", path: "/api/Phone/Generate", operationId: "generate_phone_numbers" },
  { method: "GET", path: "/api/Phone/IMEI", operationId: "get_imeis" },
  { method: "GET", path: "/api/Phone/Validate", operationId: "validate_phone_number" },
  { method: "GET", path: "/api/SocialNumber", operationId: "generate_social_number" },
  { method: "POST", path: "/api/SocialNumber", operationId: "validate_social_number" },
  { method: "POST", path: "/api/Text/Humanize", operationId: "humanize_text" },
  { method: "GET", path: "/api/Text/LoremIpsum", operationId: "generate_lorem_ipsum" },
  { method: "GET", path: "/api/Text/Password", operationId: "generate_password" },
  { method: "POST", path: "/api/Text/Review", operationId: "get_reviews" },
  { method: "POST", path: "/api/Text/Transform", operationId: "transform_text" },
];

const DEFAULT_BASE_URL = "https://randommer.io";

type QueryValue = string | number | boolean | undefined;
type PathParams = Record<string, string>;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name} (${match})`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(
  baseUrl: string,
  template: string,
  params: PathParams,
  query: Record<string, QueryValue>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = fillPath(template.startsWith("/") ? template : `/${template}`, params);
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function toJsonValue(value: unknown): JsonValue {
  if (value === undefined) return null;
  return JSON.parse(JSON.stringify(value)) as JsonValue;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RandommerClient {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request(
    method: string,
    template: string,
    query: Record<string, QueryValue>,
    pathParams: PathParams = {},
    body?: unknown
  ): Promise<JsonValue> {
    const url = buildUrl(this.baseUrl, template, pathParams, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey !== undefined && this.apiKey !== "") {
        headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
      }
      const hasBody = body !== undefined;
      if (hasBody) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) init.body = JSON.stringify(body);
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: JsonValue = null;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as JsonValue;
          } catch {
            if (response.ok) {
              return text;
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed;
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
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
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
      }
    }
    throw lastError;
  }

  /** Get Card (GET /api/Card). */
  async getCard(params: CardParams = {}): Promise<JsonValue> {
    return this.request("GET", "/api/Card", { type: params.type });
  }

  /** Get available card types (GET /api/Card/Types). */
  async getCardTypes(): Promise<JsonValue> {
    return this.request("GET", "/api/Card/Types", {});
  }

  /** Get available countries (GET /api/Finance/Countries). */
  async getFinanceCountries(): Promise<JsonValue> {
    return this.request("GET", "/api/Finance/Countries", {});
  }

  /** Get crypto address (GET /api/Finance/CryptoAddress). */
  async getCryptoAddress(params: CryptoAddressParams = {}): Promise<JsonValue> {
    return this.request("GET", "/api/Finance/CryptoAddress", { cryptoType: params.cryptoType });
  }

  /** Get available crypto types (GET /api/Finance/CryptoAddress/Types). */
  async getCryptoAddressTypes(): Promise<JsonValue> {
    return this.request("GET", "/api/Finance/CryptoAddress/Types", {});
  }

  /** Get IBAN by countryCode (GET /api/Finance/Iban/{countryCode}). */
  async getIban(params: IbanParams): Promise<JsonValue> {
    return this.request("GET", "/api/Finance/Iban/{countryCode}", {}, { countryCode: params.countryCode });
  }

  /** Validate a VAT number (POST /api/Finance/Vat/Validator). */
  async validateVat(params: VatValidatorParams): Promise<JsonValue> {
    return this.request("POST", "/api/Finance/Vat/Validator", { country: params.country, vat: params.vat });
  }

  /** Get available cultures (GET /api/Misc/Cultures). */
  async getCultures(): Promise<JsonValue> {
    return this.request("GET", "/api/Misc/Cultures", {});
  }

  /** Get random addresses (GET /api/Misc/Random-Address). */
  async getRandomAddress(params: RandomAddressParams): Promise<JsonValue> {
    return this.request("GET", "/api/Misc/Random-Address", {
      number: params.number,
      culture: params.culture,
    });
  }

  /** Get names (GET /api/Name). */
  async getNames(params: NameParams): Promise<JsonValue> {
    return this.request("GET", "/api/Name", { nameType: params.nameType, quantity: params.quantity });
  }

  /** Generate brand name suggestions (POST /api/Name/BrandName). */
  async generateBrandName(params: BrandNameParams): Promise<JsonValue> {
    return this.request("POST", "/api/Name/BrandName", { startingWords: params.startingWords });
  }

  /** Get business names for a specific culture (POST /api/Name/BusinessName). */
  async getBusinessNames(params: BusinessNameParams): Promise<JsonValue> {
    return this.request("POST", "/api/Name/BusinessName", {
      number: params.number,
      cultureCode: params.cultureCode,
    });
  }

  /** Get available name cultures (GET /api/Name/Cultures). */
  async getNameCultures(): Promise<JsonValue> {
    return this.request("GET", "/api/Name/Cultures", {});
  }

  /** Get business name suggestions (GET /api/Name/Suggestions). */
  async getNameSuggestions(params: SuggestionsParams): Promise<JsonValue> {
    return this.request("GET", "/api/Name/Suggestions", { startingWords: params.startingWords });
  }

  /** Get available phone countries (GET /api/Phone/Countries). */
  async getPhoneCountries(): Promise<JsonValue> {
    return this.request("GET", "/api/Phone/Countries", {});
  }

  /** Get bulk telephone numbers for a country (GET /api/Phone/Generate). */
  async generatePhoneNumbers(params: PhoneGenerateParams): Promise<JsonValue> {
    return this.request("GET", "/api/Phone/Generate", {
      CountryCode: params.CountryCode,
      Quantity: params.Quantity,
    });
  }

  /** Get bulk IMEIs (GET /api/Phone/IMEI). */
  async getImeis(params: PhoneImeiParams): Promise<JsonValue> {
    return this.request("GET", "/api/Phone/IMEI", { Quantity: params.Quantity });
  }

  /** Validate a phone number (GET /api/Phone/Validate). */
  async validatePhone(params: PhoneValidateParams): Promise<JsonValue> {
    return this.request("GET", "/api/Phone/Validate", {
      telephone: params.telephone,
      CountryCode: params.CountryCode,
    });
  }

  /** Generate a social security number (GET /api/SocialNumber). */
  async generateSocialNumber(): Promise<JsonValue> {
    return this.request("GET", "/api/SocialNumber", {});
  }

  /** Validate VAT/identity numbers (POST /api/SocialNumber). */
  async validateSocialNumber(params: SocialNumberValidateParams): Promise<JsonValue> {
    return this.request(
      "POST",
      "/api/SocialNumber",
      { idType: params.idType },
      {},
      toJsonValue(params.body)
    );
  }

  /** Humanize text (POST /api/Text/Humanize). */
  async humanizeText(params: HumanizeParams): Promise<JsonValue> {
    return this.request("POST", "/api/Text/Humanize", {}, {}, toJsonValue(params.body));
  }

  /** Generate lorem ipsum (GET /api/Text/LoremIpsum). */
  async generateLoremIpsum(params: LoremIpsumParams): Promise<JsonValue> {
    return this.request("GET", "/api/Text/LoremIpsum", {
      loremType: params.loremType,
      type: params.type,
      number: params.number,
    });
  }

  /** Generate password (GET /api/Text/Password). */
  async generatePassword(params: PasswordParams): Promise<JsonValue> {
    return this.request("GET", "/api/Text/Password", {
      length: params.length,
      hasDigits: params.hasDigits,
      hasUppercase: params.hasUppercase,
      hasSpecial: params.hasSpecial,
    });
  }

  /** Get reviews, max quantity 500 (POST /api/Text/Review). */
  async getReviews(params: ReviewParams): Promise<JsonValue> {
    return this.request("POST", "/api/Text/Review", {
      product: params.product,
      quantity: params.quantity,
    });
  }

  /** Transform text (POST /api/Text/Transform). */
  async transformText(params: TransformParams): Promise<JsonValue> {
    return this.request(
      "POST",
      "/api/Text/Transform",
      {
        textActionType: params.textActionType,
        caseType: params.caseType,
        find: params.find,
        replace: params.replace,
      },
      {},
      toJsonValue(params.body)
    );
  }
}

export function createClient(options: ClientOptions = {}): RandommerClient {
  return new RandommerClient(options);
}
