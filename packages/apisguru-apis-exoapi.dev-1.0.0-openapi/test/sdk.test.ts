import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExoApiClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ReverseGeocodingInput,
  UnitConverterInput,
  createGenerateBarcodeTool,
  createReverseGeocodingTool,
  createRenderHtmlTool,
  createUnitConverterTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

const GEO_SAMPLE = {
  address: "221B Baker Street, London NW1 6XE, United Kingdom",
  city: "London",
  country: "United Kingdom",
  countryCode: "GB",
  countryCode3: "GBR",
  currency: "GBP",
  houseNumber: "221B",
  lat: 51.5237498111111,
  lon: -0.1585443,
  postalCode: "NW1 6XE",
  region: "England",
  regionCode: "GB-ENG",
  street: "Baker Street",
};

const UNIT_SAMPLE = {
  from: "km",
  to: "m",
  value: 1.5,
  result: 1500,
  type: "length",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function binaryResponse(bytes: number[], contentType: string, status = 200): Response {
  return new Response(new Uint8Array(bytes), {
    status,
    headers: { "Content-Type": contentType },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all four ExoAPI operations", () => {
    const expected = [
      "GET /reverse-geocoding",
      "GET /unit-converter",
      "POST /barcode-generator",
      "POST /html-renderer",
    ];
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdkKeys).toEqual(expected);
    const mcpKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("unit_converter")?.path).toBe("/unit-converter");
  });
});

describe("ExoApiClient", () => {
  test("reverseGeocode sends lat, lon and locale as query parameters", async () => {
    const mock = makeFetch([jsonResponse(GEO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "token-123" });
    const result = await client.reverseGeocode({ lat: 51.5237498111111, lon: -0.1585443, locale: "en-GB" });

    expect(result.city).toBe("London");
    expect(result.countryCode).toBe("GB");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer token-123");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://exoapi.dev");
    expect(url.pathname).toBe("/reverse-geocoding");
    expect(url.searchParams.get("lat")).toBe("51.5237498111111");
    expect(url.searchParams.get("lon")).toBe("-0.1585443");
    expect(url.searchParams.get("locale")).toBe("en-GB");
  });

  test("convertUnit serializes from, to and value", async () => {
    const mock = makeFetch([jsonResponse(UNIT_SAMPLE)]);
    const client = new ExoApiClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.convertUnit({ from: "km", to: "m", value: 1.5 });

    expect(result.result).toBe(1500);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/unit-converter");
    expect(url.searchParams.get("from")).toBe("km");
    expect(url.searchParams.get("to")).toBe("m");
    expect(url.searchParams.get("value")).toBe("1.5");
  });

  test("generateBarcode posts a JSON body and returns binary content", async () => {
    const mock = makeFetch([binaryResponse([137, 80, 78, 71], "image/png")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateBarcode({ type: "qrcode", value: "hello", width: 256 });

    expect(result.contentType).toBe("image/png");
    expect(result.bytes.length).toBe(4);
    expect(result.bytes[0]).toBe(137);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://exoapi.dev/barcode-generator");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ type: "qrcode", value: "hello", width: 256 });
  });

  test("renderHtml posts the document options to the html renderer", async () => {
    const mock = makeFetch([binaryResponse([37, 80, 68, 70], "application/pdf")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.renderHtml({ html: "<p>Hello</p>", format: "pdf", pageSize: "a4" });

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe("%PDF");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/html-renderer");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      html: "<p>Hello</p>",
      format: "pdf",
      pageSize: "a4",
    });
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "Too many requests" }, 429, { "Retry-After": "0" }),
      jsonResponse(UNIT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.convertUnit({ from: "km", to: "m", value: 1.5 });

    expect(result.type).toBe("length");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse(GEO_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.reverseGeocode({ lat: 1, lon: 2 });

    expect(result.postalCode).toBe("NW1 6XE");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 response without retrying", async () => {
    const mock = makeFetch([jsonResponse({ title: "Unauthorized", status: "401" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.reverseGeocode({ lat: 1, lon: 2 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.convertUnit({ from: "km", to: "m", value: 1 })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects invalid parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(GEO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.convertUnit({ from: "", to: "m", value: 1 })).rejects.toThrow("from is required");
    await expect(client.generateBarcode({ type: "qrcode", value: "" })).rejects.toThrow("value is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF header injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(GEO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.reverseGeocode({ lat: 1, lon: 2 })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("reverse_geocoding handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(GEO_SAMPLE)]);
    const tool = createReverseGeocodingTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ lat: 51.5, lon: -0.15, locale: "en" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.street).toBe("Baker Street");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("locale")).toBe("en");
  });

  test("unit_converter handler returns the conversion payload", async () => {
    const mock = makeFetch([jsonResponse(UNIT_SAMPLE)]);
    const tool = createUnitConverterTool({ fetch: mock.fetch });
    const result = await tool.handler({ from: "km", to: "m", value: 1.5 });

    expect(result.result).toBe(1500);
    expect(mock.calls.length).toBe(1);
  });

  test("generate_barcode handler base64 encodes the binary artifact", async () => {
    const mock = makeFetch([binaryResponse([104, 105], "image/svg+xml")]);
    const tool = createGenerateBarcodeTool({ fetch: mock.fetch });
    const artifact = await tool.handler({ type: "qrcode", value: "hi", format: "svg" });

    expect(artifact.contentType).toBe("image/svg+xml");
    expect(artifact.byteLength).toBe(2);
    expect(atob(artifact.base64)).toBe("hi");
  });

  test("render_html handler returns the rendered PDF bytes", async () => {
    const mock = makeFetch([binaryResponse([37, 80, 68, 70], "application/pdf")]);
    const tool = createRenderHtmlTool({ fetch: mock.fetch });
    const artifact = await tool.handler({ html: "<h1>Title</h1>", title: "Doc" });

    expect(artifact.byteLength).toBe(4);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ html: "<h1>Title</h1>", title: "Doc" });
  });

  test("schemas reject empty required values and unknown properties", () => {
    expect(ReverseGeocodingInput.safeParse({ lat: 1 }).success).toBe(false);
    expect(ReverseGeocodingInput.safeParse({ lat: 200, lon: 0 }).success).toBe(false);
    expect(ReverseGeocodingInput.safeParse({ lat: 1, lon: 2, extra: true }).success).toBe(false);
    expect(UnitConverterInput.safeParse({ from: "km", to: "m", value: 1 }).success).toBe(true);
    expect(UnitConverterInput.safeParse({ from: "", to: "m", value: 1 }).success).toBe(false);
  });
});
