import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RegionHealthClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RegionHealth,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "System.local";
const LOCATION = "local";
const REGION_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths`;
const REGION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths";

const REGION: RegionHealth = {
  id: `${REGION_PATH}/${LOCATION}`,
  location: LOCATION,
  name: LOCATION,
  properties: {
    alertSummary: { criticalAlertCount: 0, warningAlertCount: 2 },
    usageMetrics: [
      {
        metricsValue: [
          { name: "Used", unit: "GB", value: 76.24941635131836 },
          { name: "Available", unit: "GB", value: 181.7333984375 },
        ],
        name: "Physical memory",
      },
    ],
  },
  tags: {},
  type: "Microsoft.InfrastructureInsights.Admin/regionHealths",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${REGION_TEMPLATE}`,
      `GET ${REGION_TEMPLATE}/{location}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RegionHealthClient", () => {
  test("listRegionHealths targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [REGION], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RegionHealthClient({ fetch, token: "secret-token" });
    const result = await client.listRegionHealths({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      filter: "healthState eq 'Warning'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(REGION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("healthState eq 'Warning'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getRegionHealth fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(REGION));
    const client = createClient({ fetch });
    const result = await client.getRegionHealth({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(result).toEqual(REGION);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGION_PATH}/${LOCATION}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [REGION] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new RegionHealthClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listRegionHealths({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RegionHealthClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getRegionHealth({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and unsafe base URLs", async () => {
    const traversal = new RegionHealthClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getRegionHealth({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: location");

    const missing = new RegionHealthClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.getRegionHealth({ subscriptionId: "", resourceGroupName: RESOURCE_GROUP, location: LOCATION }))
      .rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new RegionHealthClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listRegionHealths({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new RegionHealthClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new RegionHealthClient({ fetch: mockFetch(() => json({})).fetch, token: "bad\r\nInjected: 1" });
    await expect(
      client.listRegionHealths({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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
    expect(MCP_TOOLS).toHaveLength(2);
  });

  test("region_healths_list handler executes the SDK call", async () => {
    const payload = { value: [REGION] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new RegionHealthClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "region_healths_list");
    if (!tool) {
      throw new Error("region_healths_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("region_healths_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RegionHealthClient({ fetch }));
    const invalid = await server.callTool("region_healths_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("region_healths_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools reports both operations", async () => {
    const server = createMcpServer(new RegionHealthClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
