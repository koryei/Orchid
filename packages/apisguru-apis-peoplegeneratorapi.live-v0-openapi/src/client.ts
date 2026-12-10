/**
 * Zero-dependency TypeScript SDK for the People Generator API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Address {
  city?: string;
  country?: string;
  countryCode?: string;
  geonameId?: number;
  ipAddress?: string;
  phoneNumber?: string;
  state?: string;
  streetAddress?: string;
  zip?: string;
}

export interface Person {
  address?: Address;
  age?: number;
  bloodType?: string;
  ccNumber?: string;
  creditScore?: number;
  doB?: string;
  email?: string;
  eyeColor?: string;
  gender?: string;
  gpa?: number;
  hasChildren?: boolean;
  hasDegree?: boolean;
  height?: number;
  incomeUSD?: number;
  job?: string;
  married?: boolean;
  name?: string;
  politicalLeaning?: number;
  religion?: string;
  username?: string;
  weight?: number;
}

export interface Lifestory {
  lifestory?: string;
  person?: Person;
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

export const DEFAULT_BASE_URL = "https://peoplegeneratorapi.live";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/address", operationId: "generateAddress" },
  { method: "GET", path: "/api/address/", operationId: "generateAddress_1" },
  { method: "GET", path: "/api/lifestory", operationId: "generateLifeStory_1" },
  { method: "GET", path: "/api/lifestory/", operationId: "generateLifeStory" },
  { method: "GET", path: "/api/person", operationId: "getPerson_1" },
  { method: "GET", path: "/api/person/", operationId: "getPerson" },
  { method: "GET", path: "/api/person/age", operationId: "age_1" },
  { method: "GET", path: "/api/person/age/", operationId: "age" },
  { method: "GET", path: "/api/person/bloodtype", operationId: "bloodtype_1" },
  { method: "GET", path: "/api/person/bloodtype/", operationId: "bloodtype" },
  { method: "GET", path: "/api/person/creditcardnumber", operationId: "creditcardnumber" },
  { method: "GET", path: "/api/person/creditcardnumber/", operationId: "creditcardnumber_1" },
  { method: "GET", path: "/api/person/creditscore", operationId: "creditscore_1" },
  { method: "GET", path: "/api/person/creditscore/", operationId: "creditscore" },
  { method: "GET", path: "/api/person/email", operationId: "email" },
  { method: "GET", path: "/api/person/email/", operationId: "email_1" },
  { method: "GET", path: "/api/person/eyecolor", operationId: "eyecolor_1" },
  { method: "GET", path: "/api/person/eyecolor/", operationId: "eyecolor" },
  { method: "GET", path: "/api/person/gender", operationId: "gender" },
  { method: "GET", path: "/api/person/gender/", operationId: "gender_1" },
  { method: "GET", path: "/api/person/gpa", operationId: "gpa" },
  { method: "GET", path: "/api/person/gpa/", operationId: "gpa_1" },
  { method: "GET", path: "/api/person/haschildren", operationId: "haschildren_1" },
  { method: "GET", path: "/api/person/haschildren/", operationId: "haschildren" },
  { method: "GET", path: "/api/person/hasdegree", operationId: "hasdegree" },
  { method: "GET", path: "/api/person/hasdegree/", operationId: "hasdegree_1" },
  { method: "GET", path: "/api/person/height", operationId: "height" },
  { method: "GET", path: "/api/person/height/", operationId: "height_1" },
  { method: "GET", path: "/api/person/income", operationId: "income" },
  { method: "GET", path: "/api/person/income/", operationId: "income_1" },
  { method: "GET", path: "/api/person/job", operationId: "job" },
  { method: "GET", path: "/api/person/job/", operationId: "job_1" },
  { method: "GET", path: "/api/person/maritalstatus", operationId: "maritalstatus_1" },
  { method: "GET", path: "/api/person/maritalstatus/", operationId: "maritalstatus" },
  { method: "GET", path: "/api/person/name", operationId: "name_1" },
  { method: "GET", path: "/api/person/name/", operationId: "name" },
  { method: "GET", path: "/api/person/politicalleaning", operationId: "politicalLeaning" },
  { method: "GET", path: "/api/person/politicalleaning/", operationId: "politicalLeaning_1" },
  { method: "GET", path: "/api/person/religion", operationId: "religion_1" },
  { method: "GET", path: "/api/person/religion/", operationId: "religion" },
  { method: "GET", path: "/api/person/username", operationId: "username_1" },
  { method: "GET", path: "/api/person/username/", operationId: "username" },
  { method: "GET", path: "/api/person/weight", operationId: "weight" },
  { method: "GET", path: "/api/person/weight/", operationId: "weight_1" },
  { method: "GET", path: "/api/person/{number}", operationId: "getCompressedPerson_1" },
  { method: "GET", path: "/api/person/{number}/", operationId: "getCompressedPerson" },
];

export function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined> = {}
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export function assertPersonNumber(value: number): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new Error("number must be an integer");
  }
  if (value < -2147483648 || value > 2147483647) {
    throw new Error("number must fit in a signed 32-bit integer");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class PeopleGeneratorClient {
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

  async request<T>(path: string, query: Record<string, string | undefined> = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("accept", "*/*");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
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

  /** GET /api/address */
  generateAddress(): Promise<Address> {
    return this.request<Address>("/api/address");
  }

  /** GET /api/address/ */
  generateAddressTrailing(): Promise<Address> {
    return this.request<Address>("/api/address/");
  }

  /** GET /api/lifestory */
  generateLifeStory(): Promise<Lifestory> {
    return this.request<Lifestory>("/api/lifestory");
  }

  /** GET /api/lifestory/ */
  generateLifeStoryTrailing(): Promise<Lifestory> {
    return this.request<Lifestory>("/api/lifestory/");
  }

  /** GET /api/person */
  getPerson(): Promise<Person> {
    return this.request<Person>("/api/person");
  }

  /** GET /api/person/ */
  getPersonTrailing(): Promise<Person> {
    return this.request<Person>("/api/person/");
  }

  /** GET /api/person/{number} */
  getCompressedPerson(number: number): Promise<string[]> {
    const id = assertPersonNumber(number);
    return this.request<string[]>(`/api/person/${encodeURIComponent(String(id))}`);
  }

  /** GET /api/person/{number}/ */
  getCompressedPersonTrailing(number: number): Promise<string[]> {
    const id = assertPersonNumber(number);
    return this.request<string[]>(`/api/person/${encodeURIComponent(String(id))}/`);
  }

  /** GET /api/person/age */
  age(): Promise<number> {
    return this.request<number>("/api/person/age");
  }

  /** GET /api/person/age/ */
  ageTrailing(): Promise<number> {
    return this.request<number>("/api/person/age/");
  }

  /** GET /api/person/bloodtype */
  bloodType(): Promise<string> {
    return this.request<string>("/api/person/bloodtype");
  }

  /** GET /api/person/bloodtype/ */
  bloodTypeTrailing(): Promise<string> {
    return this.request<string>("/api/person/bloodtype/");
  }

  /** GET /api/person/creditcardnumber */
  creditCardNumber(): Promise<string> {
    return this.request<string>("/api/person/creditcardnumber");
  }

  /** GET /api/person/creditcardnumber/ */
  creditCardNumberTrailing(): Promise<string> {
    return this.request<string>("/api/person/creditcardnumber/");
  }

  /** GET /api/person/creditscore */
  creditScore(): Promise<number> {
    return this.request<number>("/api/person/creditscore");
  }

  /** GET /api/person/creditscore/ */
  creditScoreTrailing(): Promise<number> {
    return this.request<number>("/api/person/creditscore/");
  }

  /** GET /api/person/email */
  email(): Promise<string> {
    return this.request<string>("/api/person/email");
  }

  /** GET /api/person/email/ */
  emailTrailing(): Promise<string> {
    return this.request<string>("/api/person/email/");
  }

  /** GET /api/person/eyecolor */
  eyeColor(): Promise<string> {
    return this.request<string>("/api/person/eyecolor");
  }

  /** GET /api/person/eyecolor/ */
  eyeColorTrailing(): Promise<string> {
    return this.request<string>("/api/person/eyecolor/");
  }

  /** GET /api/person/gender */
  gender(): Promise<string> {
    return this.request<string>("/api/person/gender");
  }

  /** GET /api/person/gender/ */
  genderTrailing(): Promise<string> {
    return this.request<string>("/api/person/gender/");
  }

  /** GET /api/person/gpa */
  gpa(): Promise<number> {
    return this.request<number>("/api/person/gpa");
  }

  /** GET /api/person/gpa/ */
  gpaTrailing(): Promise<number> {
    return this.request<number>("/api/person/gpa/");
  }

  /** GET /api/person/haschildren */
  hasChildren(): Promise<boolean> {
    return this.request<boolean>("/api/person/haschildren");
  }

  /** GET /api/person/haschildren/ */
  hasChildrenTrailing(): Promise<boolean> {
    return this.request<boolean>("/api/person/haschildren/");
  }

  /** GET /api/person/hasdegree */
  hasDegree(): Promise<boolean> {
    return this.request<boolean>("/api/person/hasdegree");
  }

  /** GET /api/person/hasdegree/ */
  hasDegreeTrailing(): Promise<boolean> {
    return this.request<boolean>("/api/person/hasdegree/");
  }

  /** GET /api/person/height */
  height(): Promise<number> {
    return this.request<number>("/api/person/height");
  }

  /** GET /api/person/height/ */
  heightTrailing(): Promise<number> {
    return this.request<number>("/api/person/height/");
  }

  /** GET /api/person/income */
  income(): Promise<number> {
    return this.request<number>("/api/person/income");
  }

  /** GET /api/person/income/ */
  incomeTrailing(): Promise<number> {
    return this.request<number>("/api/person/income/");
  }

  /** GET /api/person/job */
  job(): Promise<string> {
    return this.request<string>("/api/person/job");
  }

  /** GET /api/person/job/ */
  jobTrailing(): Promise<string> {
    return this.request<string>("/api/person/job/");
  }

  /** GET /api/person/maritalstatus */
  maritalStatus(): Promise<boolean> {
    return this.request<boolean>("/api/person/maritalstatus");
  }

  /** GET /api/person/maritalstatus/ */
  maritalStatusTrailing(): Promise<boolean> {
    return this.request<boolean>("/api/person/maritalstatus/");
  }

  /** GET /api/person/name */
  name(): Promise<string> {
    return this.request<string>("/api/person/name");
  }

  /** GET /api/person/name/ */
  nameTrailing(): Promise<string> {
    return this.request<string>("/api/person/name/");
  }

  /** GET /api/person/politicalleaning */
  politicalLeaning(): Promise<number> {
    return this.request<number>("/api/person/politicalleaning");
  }

  /** GET /api/person/politicalleaning/ */
  politicalLeaningTrailing(): Promise<number> {
    return this.request<number>("/api/person/politicalleaning/");
  }

  /** GET /api/person/religion */
  religion(): Promise<string> {
    return this.request<string>("/api/person/religion");
  }

  /** GET /api/person/religion/ */
  religionTrailing(): Promise<string> {
    return this.request<string>("/api/person/religion/");
  }

  /** GET /api/person/username */
  username(): Promise<string> {
    return this.request<string>("/api/person/username");
  }

  /** GET /api/person/username/ */
  usernameTrailing(): Promise<string> {
    return this.request<string>("/api/person/username/");
  }

  /** GET /api/person/weight */
  weight(): Promise<number> {
    return this.request<number>("/api/person/weight");
  }

  /** GET /api/person/weight/ */
  weightTrailing(): Promise<number> {
    return this.request<number>("/api/person/weight/");
  }
}

export function createClient(options: ClientOptions = {}): PeopleGeneratorClient {
  return new PeopleGeneratorClient(options);
}
