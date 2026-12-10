import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlCapabilitiesClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  CapabilitiesListByLocationInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const CAPABILITIES = {
  name: "North Central US",
  status: "Available",
  supportedServerVersions: [
    {
      name: "12.0",
      status: "Default",
      supportedEditions: [
        {
          name: "GeneralPurpose",
          status: "Default",
          zoneRedundant: false,
          supportedServiceLevelObjectives: [
            {
              id: "f21733ad-9b9b-4d4e-a4fa-94a133c41718",
              name: "GP_Gen5_2",
              status: "Default",
              sku: { capacity: 2, family: "Gen5", name: "GP_Gen5", tier: "GeneralPurpose" },
              performanceLevel: { unit: "VCores", value: 2 },
            },
          ],
        },
      ],
    },
  ],
  supportedManagedInstanceVersions: [
    {
      name: "12.0",
      status: "Default",
      supportedEditions: [{ name: "GeneralPurpose", status: "Default" }],
    },
  ],
};

const ENDPOINT_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the Capabilities_ListByLocation operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe(ENDPOINT_PATH);
    expect(entry?.operationId).toBe("Capabilities_ListByLocation");
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("sql_capabilities_list_by_location")?.path).toBe(ENDPOINT_PATH);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(ENDPOINT_PATH, { subscriptionId: "sub-1", locationName: "eastus2euap" })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Sql/locations/eastus2euap/capabilities");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(ENDPOINT_PATH, { subscriptionId: "sub-1" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("eastus2")).toBe("eastus2");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("SqlCapabilitiesClient", () => {
  test("listByLocation calls the capabilities endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(CAPABILITIES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" });

    expect(result?.name).toBe("North Central US");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Sql/locations/eastus2euap/capabilities"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.has("include")).toBe(false);
  });

  test("listByLocation forwards the include capability group", async () => {
    const mock = makeFetch([jsonResponse(CAPABILITIES)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listByLocation({
      subscriptionId: "sub-1",
      locationName: "eastus2euap",
      include: "supportedEditions",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("include")).toBe("supportedEditions");
  });

  test("listByLocation honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(CAPABILITIES)]);
    const client = new SqlCapabilitiesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(CAPABILITIES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" });

    expect(result?.status).toBe("Available");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "InvalidLocation" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CAPABILITIES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listByLocation({ subscriptionId: "", locationName: "eastus2euap" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(CAPABILITIES)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(
      client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(CAPABILITIES)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.listByLocation({ subscriptionId: "sub-1", locationName: "eastus2euap" })
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("sql_capabilities_list_by_location handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(CAPABILITIES)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_capabilities_list_by_location");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      locationName: "eastus2euap",
      include: "supportedManagedInstanceVersions",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("include")).toBe("supportedManagedInstanceVersions");
  });

  test("handler rejects an unknown include value", () => {
    const parsed = CapabilitiesListByLocationInput.safeParse({
      subscriptionId: "sub-1",
      locationName: "eastus2euap",
      include: "unsupportedGroup",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("Zod schemas", () => {
  test("CapabilitiesListByLocationInput rejects unknown properties", () => {
    expect(
      CapabilitiesListByLocationInput.safeParse({
        subscriptionId: "s",
        locationName: "eastus2euap",
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("CapabilitiesListByLocationInput rejects empty identifiers", () => {
    expect(CapabilitiesListByLocationInput.safeParse({ subscriptionId: "", locationName: "x" }).success).toBe(
      false
    );
    expect(CapabilitiesListByLocationInput.safeParse({ subscriptionId: "s", locationName: "" }).success).toBe(
      false
    );
  });
});
