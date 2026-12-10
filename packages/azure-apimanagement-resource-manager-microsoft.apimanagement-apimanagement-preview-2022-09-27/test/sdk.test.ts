import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const REGIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/regions";

const regionParams = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${REGIONS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRegions builds the templated path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "East US", isMasterRegion: true }], count: 1 })
    );
    const client = new OrchidClient({ fetch, bearerToken: "secret-token" });
    const result = await client.listRegions(regionParams);
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("East US");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/regions"
    );
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRegions honours a per-call api-version and custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.listRegions({ ...regionParams, apiVersion: "2099-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith("/root/subscriptions/sub-1/")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("path parameters are percent-encoded to block traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listRegions({ ...regionParams, serviceName: "../../admin\r\nX-Injected: 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).not.toContain("../");
    expect(url.pathname).toContain("..%2F..%2Fadmin%0D%0AX-Injected%3A%201");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRegions(regionParams)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRegions(regionParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listRegions(regionParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRegions(regionParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRegions(regionParams, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/regions")).toThrow("Unsupported protocol");
    expect(() => fillPath(REGIONS_PATH, { subscriptionId: "s" })).toThrow(
      "Missing path parameter: resourceGroupName"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${REGIONS_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("region_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "West Europe" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "region_list_by_service");
    if (!tool) {
      throw new Error("region_list_by_service tool missing");
    }
    const result = await tool.handler(regionParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"West Europe\"}]}");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("region_list_by_service", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("region_list_by_service", regionParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
