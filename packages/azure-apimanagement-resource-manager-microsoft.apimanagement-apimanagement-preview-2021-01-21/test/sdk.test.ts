import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RegionListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SAMPLE_REGIONS: RegionListResult = {
  count: 1,
  nextLink: "",
  value: [{ isDeleted: false, isMasterRegion: true, name: "West US" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/regions`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["Region_ListByService"]);
  });
});

describe("OrchidClient", () => {
  test("regionListByService decodes the list and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_REGIONS));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.regionListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(result).toEqual(SAMPLE_REGIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/regions`);
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("encodes path segments and honours an explicit apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_REGIONS));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const result = await client.regionListByService({
      resourceGroupName: "rg one",
      serviceName: "svc",
      apiVersion: "2021-01-01-preview",
    });
    expect(result).toEqual(SAMPLE_REGIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2F1/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/svc/regions"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_REGIONS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(result).toEqual(SAMPLE_REGIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/regions")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(SAMPLE_REGIONS));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("keeps the default base URL same-origin (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com", subscriptionId: "subid" });
    expect(client.buildUrl("/regions").origin).toBe("https://management.azure.com");
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.resolvePath(SERVICE_TEMPLATE, { subscriptionId: "", resourceGroupName: "rg" })).toThrow(
      "Path parameter must not be empty"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/regions`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("region_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_REGIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "region_list_by_service");
    if (!tool) {
      throw new Error("region_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_REGIONS);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("region_list_by_service", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("region_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_REGIONS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
