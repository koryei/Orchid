import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlCapabilitiesClient,
  createClient,
  type FetchLike,
  type LocationCapabilities,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "eastus2euap";
const CAPABILITIES_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Sql/locations/${LOCATION}/capabilities`;

const CAPABILITIES: LocationCapabilities = {
  name: "East US 2 EUAP",
  status: "Available",
  supportedServerVersions: [
    {
      name: "12.0",
      status: "Default",
      supportedEditions: [
        {
          name: "Standard",
          status: "Default",
          supportedServiceLevelObjectives: [
            {
              id: "f1173c43-91bd-4aaa-973c-54e79e15235b",
              name: "S0",
              status: "Default",
              performanceLevel: { unit: "DTU", value: 10 },
              includedMaxSize: { limit: 256000, unit: "Megabytes", status: "Available" },
              supportedMaxSizes: [{ limit: 250, unit: "Gigabytes", status: "Default" }],
            },
          ],
        },
      ],
    },
  ],
  supportedElasticPoolEditions: [
    {
      name: "Standard",
      status: "Default",
      supportedElasticPoolDtus: [
        {
          limit: 50,
          maxDatabaseCount: 100,
          status: "Available",
          includedMaxSize: { limit: 51200, unit: "Megabytes", status: "Available" },
          supportedMaxSizes: [{ limit: 51200, unit: "Megabytes", status: "Default" }],
        },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers the single OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Capabilities_ListByLocation");
  });
});

describe("SqlCapabilitiesClient", () => {
  test("listCapabilitiesByLocation targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CAPABILITIES));
    const client = new SqlCapabilitiesClient({ fetch, token: "secret-token" });
    const result = await client.listCapabilitiesByLocation({
      subscriptionId: SUBSCRIPTION,
      locationName: LOCATION,
    });
    expect(result).toEqual(CAPABILITIES);
    expect(result.supportedServerVersions?.[0]?.name).toBe("12.0");

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CAPABILITIES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("path parameters are percent-encoded and custom api versions are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json(CAPABILITIES));
    const client = createClient({ fetch, apiVersion: "2015-05-01-preview" });
    await client.listCapabilitiesByLocation({
      subscriptionId: SUBSCRIPTION,
      locationName: "west us/../central",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Sql/locations/west%20us%2F..%2Fcentral/capabilities`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CAPABILITIES)
    );
    const client = new SqlCapabilitiesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listCapabilitiesByLocation({ subscriptionId: SUBSCRIPTION, locationName: LOCATION })
    ).resolves.toEqual(CAPABILITIES);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 persists", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SqlCapabilitiesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listCapabilitiesByLocation({ subscriptionId: SUBSCRIPTION, locationName: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new SqlCapabilitiesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listCapabilitiesByLocation({ subscriptionId: SUBSCRIPTION, locationName: ".." })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new SqlCapabilitiesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listCapabilitiesByLocation({ subscriptionId: SUBSCRIPTION, locationName: LOCATION })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new SqlCapabilitiesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("capabilities_list_by_location handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CAPABILITIES));
    const tools = createMcpTools(new SqlCapabilitiesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "capabilities_list_by_location");
    if (!tool) {
      throw new Error("capabilities_list_by_location tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, locationName: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CAPABILITIES));
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlCapabilitiesClient({ fetch }));
    const invalid = await server.callTool("capabilities_list_by_location", {
      subscriptionId: "",
      locationName: LOCATION,
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("capabilities_list_by_location", {
      subscriptionId: SUBSCRIPTION,
      locationName: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new SqlCapabilitiesClient());
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("capabilities_list_by_location");
  });
});
