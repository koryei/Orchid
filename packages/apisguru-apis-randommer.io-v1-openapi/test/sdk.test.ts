import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RandommerClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonValue,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createGetIbanTool,
  createValidateSocialNumberTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

function jsonResponse(body: JsonValue, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SPEC_PATHS = [
  "GET /api/Card",
  "GET /api/Card/Types",
  "GET /api/Finance/Countries",
  "GET /api/Finance/CryptoAddress",
  "GET /api/Finance/CryptoAddress/Types",
  "GET /api/Finance/Iban/{countryCode}",
  "POST /api/Finance/Vat/Validator",
  "GET /api/Misc/Cultures",
  "GET /api/Misc/Random-Address",
  "GET /api/Name",
  "POST /api/Name/BrandName",
  "POST /api/Name/BusinessName",
  "GET /api/Name/Cultures",
  "GET /api/Name/Suggestions",
  "GET /api/Phone/Countries",
  "GET /api/Phone/Generate",
  "GET /api/Phone/IMEI",
  "GET /api/Phone/Validate",
  "GET /api/SocialNumber",
  "POST /api/SocialNumber",
  "POST /api/Text/Humanize",
  "GET /api/Text/LoremIpsum",
  "GET /api/Text/Password",
  "POST /api/Text/Review",
  "POST /api/Text/Transform",
];

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys.sort()).toEqual([...SPEC_PATHS].sort());
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every OpenAPI operation with schema and handler", () => {
    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(toolKeys.sort()).toEqual([...SPEC_PATHS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("RandommerClient", () => {
  test("GET /api/Card sends the type query parameter and the API key header", async () => {
    const mock = makeFetch([jsonResponse(["4111 1111 1111 1111"])]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.getCard({ type: "visa" });

    expect(result).toEqual(["4111 1111 1111 1111"]);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://randommer.io");
    expect(url.pathname).toBe("/api/Card");
    expect(url.searchParams.get("type")).toBe("visa");
    expect(call?.headers.get("X-Api-Key")).toBe("secret-key");
  });

  test("GET /api/Finance/Iban/{countryCode} encodes the path parameter", async () => {
    const mock = makeFetch([jsonResponse("NL91ABNA0417164300")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getIban({ countryCode: "NL" });

    expect(typeof result).toBe("string");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/Finance/Iban/NL");
  });

  test("POST /api/Finance/Vat/Validator sends query parameters without a body", async () => {
    const mock = makeFetch([jsonResponse(true)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.validateVat({ country: "NL", vat: "NL000000000B01" });

    expect(result).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBeUndefined();
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("country")).toBe("NL");
    expect(url.searchParams.get("vat")).toBe("NL000000000B01");
  });

  test("POST /api/SocialNumber sends the idType query parameter and a JSON body", async () => {
    const mock = makeFetch([jsonResponse({ valid: true })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.validateSocialNumber({
      idType: "VAT",
      body: { country: "NL", number: "NL000000000B01" },
    });

    expect(result).toEqual({ valid: true });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ country: "NL", number: "NL000000000B01" });
    expect(new URL(call?.url ?? "").searchParams.get("idType")).toBe("VAT");
  });

  test("POST /api/Text/Transform forwards every optional query parameter", async () => {
    const mock = makeFetch([jsonResponse("HELLO")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.transformText({
      textActionType: "Replace",
      caseType: "UpperCase",
      find: "hi",
      replace: "hello",
      body: { text: "hi there" },
    });

    expect(result).toBe("HELLO");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Text/Transform");
    expect(url.searchParams.get("textActionType")).toBe("Replace");
    expect(url.searchParams.get("caseType")).toBe("UpperCase");
    expect(url.searchParams.get("find")).toBe("hi");
    expect(url.searchParams.get("replace")).toBe("hello");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ text: "hi there" });
  });

  test("GET endpoints serialize numbers and booleans as strings", async () => {
    const mock = makeFetch([jsonResponse(["+31612345678"])]);
    const client = createClient({ fetch: mock.fetch });
    await client.generatePhoneNumbers({ CountryCode: "NL", Quantity: 3 });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("CountryCode")).toBe("NL");
    expect(url.searchParams.get("Quantity")).toBe("3");

    const passwordMock = makeFetch([jsonResponse("abc123")]);
    const passwordClient = createClient({ fetch: passwordMock.fetch });
    await passwordClient.generatePassword({
      length: 12,
      hasDigits: true,
      hasUppercase: false,
      hasSpecial: true,
    });
    const passwordUrl = new URL(passwordMock.calls[0]?.url ?? "");
    expect(passwordUrl.searchParams.get("hasDigits")).toBe("true");
    expect(passwordUrl.searchParams.get("hasUppercase")).toBe("false");
    expect(passwordUrl.searchParams.get("length")).toBe("12");
  });

  test("every SDK method issues exactly one request", async () => {
    const mock = makeFetch(Array.from({ length: 25 }, () => jsonResponse({ ok: true })));
    const working = new RandommerClient({ fetch: mock.fetch });
    await working.getCard();
    await working.getCardTypes();
    await working.getFinanceCountries();
    await working.getCryptoAddress({ cryptoType: "BTC" });
    await working.getCryptoAddressTypes();
    await working.getIban({ countryCode: "US" });
    await working.validateVat({ country: "US", vat: "123" });
    await working.getCultures();
    await working.getRandomAddress({ number: 2, culture: "en" });
    await working.getNames({ nameType: "fullname", quantity: 2 });
    await working.generateBrandName({ startingWords: "acu" });
    await working.getBusinessNames({ number: 2, cultureCode: "en_US" });
    await working.getNameCultures();
    await working.getNameSuggestions({ startingWords: "acu" });
    await working.getPhoneCountries();
    await working.generatePhoneNumbers({ CountryCode: "US", Quantity: 2 });
    await working.getImeis({ Quantity: 2 });
    await working.validatePhone({ telephone: "5551234", CountryCode: "US" });
    await working.generateSocialNumber();
    await working.validateSocialNumber({ idType: "SSN", body: { country: "US", number: "123" } });
    await working.humanizeText({ body: { text: "hello" } });
    await working.generateLoremIpsum({ loremType: "normal", type: "words", number: 5 });
    await working.generatePassword({
      length: 8,
      hasDigits: true,
      hasUppercase: true,
      hasSpecial: false,
    });
    await working.getReviews({ product: "phone", quantity: 1 });
    await working.transformText({ textActionType: "Transform", body: { text: "hello" } });

    expect(mock.calls.length).toBe(25);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(["ok"]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCardTypes();

    expect(result).toEqual(["ok"]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(["ok"]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPhoneCountries();

    expect(result).toEqual(["ok"]);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCultures()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("returns raw text when a successful response is not JSON", async () => {
    const mock = makeFetch([rawResponse("plain text")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCardTypes();

    expect(result).toBe("plain text");
  });

  test("rejects an unsafe base URL protocol", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getCardTypes()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF injection attempt in a header value", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getCardTypes()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_iban handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse("NL91ABNA0417164300")]);
    const tool = createGetIbanTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ countryCode: "NL" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toBe("NL91ABNA0417164300");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/Finance/Iban/NL");
  });

  test("get_iban schema rejects a three letter country code", () => {
    const tool = findTool("get_iban");
    expect(tool?.inputSchema.safeParse({ countryCode: "NLD" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("get_names schema rejects an unknown name type and unknown properties", () => {
    const tool = findTool("get_names");
    expect(tool?.inputSchema.safeParse({ nameType: "nickname", quantity: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ nameType: "surname", quantity: 1, extra: true }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ nameType: "surname", quantity: 1 }).success).toBe(true);
  });

  test("get_reviews schema enforces the maximum quantity of 500", () => {
    const tool = findTool("get_reviews");
    expect(tool?.inputSchema.safeParse({ product: "phone", quantity: 501 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ product: "phone", quantity: 500 }).success).toBe(true);
  });

  test("validate_social_number handler forwards the body and idType", async () => {
    const mock = makeFetch([jsonResponse({ valid: true })]);
    const tool = createValidateSocialNumberTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      idType: "SSN",
      body: { country: "US", number: "123-45-6789" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual({ valid: true });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").searchParams.get("idType")).toBe("SSN");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ country: "US", number: "123-45-6789" });
  });

  test("validate_social_number schema rejects an invalid idType", () => {
    const tool = findTool("validate_social_number");
    const parsed = tool?.inputSchema.safeParse({
      idType: "PASSPORT",
      body: { country: "US", number: "123" },
    });
    expect(parsed?.success).toBe(false);
  });

  test("parameterless tools accept an empty object and reject unknown keys", () => {
    for (const name of ["get_card_types", "get_cultures", "generate_social_number"]) {
      const tool = findTool(name);
      expect(tool?.inputSchema.safeParse({}).success).toBe(true);
      expect(tool?.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    }
  });
});
