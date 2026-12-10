import { describe, expect, test } from "bun:test";
import { AtmLocatorClient, ApiError, SDK_ENDPOINTS, createClient, type AtmResponse } from "../src/client.js";
import {
  GetAtmsByCountryAndTownInput,
  GetAtmsByCountryInput,
  GetAtmsByGeoLocationInput,
  GetAtmsByPostcodeInput,
  GetAtmsInput,
  MCP_TOOLS,
  createGetAtmsByCountryAndTownTool,
  createGetAtmsByCountryTool,
  createGetAtmsByGeoLocationTool,
  createGetAtmsByPostcodeTool,
  createGetAtmsTool,
  findTool,
  type AnyMcpTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_ATM_RESPONSE = {
  meta: {
    Agreement:
      "Use of the APIs and any related data will be subject to the terms of the Open Licence and subject to terms and conditions",
    LastUpdated: "2024-01-01T00:00:00Z",
    License: "https://www.openbanking.org.uk/open-licence",
    TermsOfUse: "https://www.openbanking.org.uk/terms",
    TotalResults: 1,
  },
  data: [
    {
      Brand: [
        {
          BrandName: "HSBC UK",
          ATM: [
            {
              Identification: "ATM-0001",
              SupportedCurrencies: ["GBP"],
              Location: {
                PostalAddress: {
                  BuildingNumber: "8",
                  StreetName: "Canada Square",
                  TownName: "London",
                  Country: "GB",
                  PostCode: "E145HQ",
                  AddressLine: ["8 Canada Square"],
                  GeoLocation: {
                    GeographicCoordinates: { Latitude: "51.504536", Longitude: "-0.019105" },
                  },
                },
                LocationCategory: ["BranchExternal"],
              },
              ATMServices: ["CashWithdrawal", "Balance"],
              Accessibility: ["WheelchairAccess"],
              Access24HoursIndicator: true,
              SupportedLanguages: ["en"],
            },
          ],
        },
      ],
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/prs.openbanking.opendata.v2.2+json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/prs.openbanking.opendata.v2.2+json" },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({ status: "500", title: "Internal server error" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /open-banking/v2.2/atms",
      "GET /x-open-banking/v2.2/atms/country/{country}",
      "GET /x-open-banking/v2.2/atms/country/{country}/town/{town}",
      "GET /x-open-banking/v2.2/atms/geo-location/lat/{latitude}/long/{longitude}",
      "GET /x-open-banking/v2.2/atms/postcode/{postcode}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers every endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_atms_by_postcode")?.operationId).toBe("get_atms_by_postcode");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("AtmLocatorClient", () => {
  test("getAtms calls the base Open Banking path and parses the payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ATM_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Key": "k-1" } });
    const result = await client.getAtms();

    expect(result.meta.TotalResults).toBe(1);
    expect(result.data[0]?.Brand[0]?.ATM[0]?.Identification).toBe("ATM-0001");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://dikpeqbnwi3kx.cloudfront.net");
    expect(url.pathname).toBe("/open-banking/v2.2/atms");
    expect(call?.headers.accept).toBe("application/prs.openbanking.opendata.v2.2+json");
    expect(call?.headers["x-api-key"]).toBe("k-1");
  });

  test("path parameters are URL encoded for country, town and postcode", async () => {
    const mock = makeFetch([
      jsonResponse(SAMPLE_ATM_RESPONSE),
      jsonResponse(SAMPLE_ATM_RESPONSE),
      jsonResponse(SAMPLE_ATM_RESPONSE),
    ]);
    const client = new AtmLocatorClient({ fetch: mock.fetch, baseUrl: "https://example.test" });

    await client.getAtmsByCountry("GB");
    await client.getAtmsByCountryAndTown("GB", "Milton Keynes");
    await client.getAtmsByPostcode("SW1A 1AA");

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/x-open-banking/v2.2/atms/country/GB");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/x-open-banking/v2.2/atms/country/GB/town/Milton%20Keynes"
    );
    expect(new URL(mock.calls[2]?.url ?? "").pathname).toBe("/x-open-banking/v2.2/atms/postcode/SW1A%201AA");
  });

  test("getAtmsByGeoLocation sends the radius query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ATM_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getAtmsByGeoLocation({ latitude: "51.50551621597067", longitude: "-0.0180120225995", radius: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/x-open-banking/v2.2/atms/geo-location/lat/51.50551621597067/long/-0.0180120225995");
    expect(url.searchParams.get("radius")).toBe("5");
  });

  test("getAtmsByGeoLocation rejects invalid coordinates, radius and empty segments", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ATM_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getAtmsByGeoLocation({ latitude: "91.0", longitude: "0.0", radius: 1 })
    ).rejects.toThrow("latitude must be between -90 and 90");
    await expect(
      client.getAtmsByGeoLocation({ latitude: "0.0", longitude: "-181.0", radius: 1 })
    ).rejects.toThrow("longitude must be between -180 and 180");
    await expect(
      client.getAtmsByGeoLocation({ latitude: "0.0", longitude: "0.0", radius: 11 })
    ).rejects.toThrow("radius must be an integer between 1 and 10");
    await expect(
      client.getAtmsByGeoLocation({ latitude: "abc", longitude: "0.0", radius: 1 })
    ).rejects.toThrow("latitude must be a decimal degree string");
    await expect(client.getAtmsByCountry("")).rejects.toThrow("country must be a non-empty string");
    await expect(client.getAtmsByPostcode("SW1A\r\nX-Injected: 1")).rejects.toThrow(
      "postcode must not contain CRLF sequences"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "429", title: "Too many requests" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_ATM_RESPONSE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAtms();

    expect(result.data.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses and finally throws an ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "503", title: "Service temporarily unavailable" }, 503),
      jsonResponse({ status: "503", title: "Service temporarily unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    await expect(client.getAtms()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const payload = {
      status: "400",
      title: "Bad request",
      description: "You have sent a request which could not be understood.",
    };
    const mock = makeFetch([jsonResponse(payload, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getAtmsByCountry("ZZ");
      throw new Error("expected ApiError to be thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect(apiError.body).toEqual(payload);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAtms()).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getAtms()).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection and non-HTTP base URLs", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ATM_RESPONSE)]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.getAtms()).rejects.toThrow("Invalid CRLF sequence in header value");

    const unsafe = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(unsafe.getAtms()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and reaches the SDK client", async () => {
    const mock = makeFetch([
      jsonResponse(SAMPLE_ATM_RESPONSE),
      jsonResponse(SAMPLE_ATM_RESPONSE),
      jsonResponse(SAMPLE_ATM_RESPONSE),
      jsonResponse(SAMPLE_ATM_RESPONSE),
      jsonResponse(SAMPLE_ATM_RESPONSE),
    ]);
    const tools: AnyMcpTool[] = [
      createGetAtmsTool({ fetch: mock.fetch }),
      createGetAtmsByCountryTool({ fetch: mock.fetch }),
      createGetAtmsByCountryAndTownTool({ fetch: mock.fetch }),
      createGetAtmsByGeoLocationTool({ fetch: mock.fetch }),
      createGetAtmsByPostcodeTool({ fetch: mock.fetch }),
    ];
    const inputs: unknown[] = [
      {},
      { country: "GB" },
      { country: "GB", town: "London" },
      { latitude: "51.50551621597067", longitude: "-0.0180120225995", radius: 2 },
      { postcode: "SW1A1AA" },
    ];

    for (let index = 0; index < tools.length; index++) {
      const tool = tools[index];
      expect(tool).toBeDefined();
      if (!tool) continue;
      const parsed = tool.inputSchema.safeParse(inputs[index]);
      expect(parsed.success).toBe(true);
      if (!parsed.success) continue;
      const result: AtmResponse = await tool.handler(parsed.data);
      expect(result.data[0]?.Brand[0]?.BrandName).toBe("HSBC UK");
    }
    expect(mock.calls.length).toBe(5);
    expect(new URL(mock.calls[3]?.url ?? "").searchParams.get("radius")).toBe("2");
  });

  test("input schemas reject invalid and unknown input", () => {
    expect(GetAtmsInput.safeParse({}).success).toBe(true);
    expect(GetAtmsInput.safeParse({ unexpected: 1 }).success).toBe(false);
    expect(GetAtmsByCountryInput.safeParse({ country: "" }).success).toBe(false);
    expect(GetAtmsByCountryInput.safeParse({}).success).toBe(false);
    expect(GetAtmsByCountryAndTownInput.safeParse({ country: "GB", town: "" }).success).toBe(false);
    expect(GetAtmsByGeoLocationInput.safeParse({ latitude: "1", longitude: "2", radius: 0 }).success).toBe(false);
    expect(GetAtmsByGeoLocationInput.safeParse({ latitude: "1", longitude: "2", radius: 11 }).success).toBe(false);
    expect(GetAtmsByGeoLocationInput.safeParse({ latitude: "nope", longitude: "2", radius: 1 }).success).toBe(false);
    expect(GetAtmsByGeoLocationInput.safeParse({ latitude: "1", longitude: "2", radius: 1 }).success).toBe(true);
    expect(GetAtmsByPostcodeInput.safeParse({ postcode: "SW1A1AA" }).success).toBe(true);
    expect(GetAtmsByPostcodeInput.safeParse({ postcode: "SW1A1AA", extra: true }).success).toBe(false);
  });
});
