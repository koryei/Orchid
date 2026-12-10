import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ResourceSku,
  type ResourceSkusResult,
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

const SKU: ResourceSku = {
  name: "Standard_A0",
  resourceType: "virtualMachines",
  family: "standardA0_A7Family",
  locations: ["westus"],
  size: "A0",
  tier: "Standard",
  capabilities: [{ name: "vCPUs", value: "1" }],
  capacity: { minimum: 1, maximum: 4, default: 1, scaleType: "Manual" },
};

const RESULT: ResourceSkusResult = { value: [SKU] };

const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(SKUS_PATH);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ResourceSkus_List");
  });
});

describe("OrchidClient", () => {
  test("resourceSkusList interpolates the subscription and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.resourceSkusList({ subscriptionId: "sub" });
    expect(result).toEqual(RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Compute/skus");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(url.searchParams.get("$filter")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("resourceSkusList forwards $filter, apiVersion overrides and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.resourceSkusList({
      subscriptionId: "sub id",
      filter: "location eq 'westus'",
      apiVersion: "2019-04-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Compute/skus");
    expect(url.searchParams.get("$filter")).toBe("location eq 'westus'");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("resourceSkusListAll follows nextLink pagination across pages", async () => {
    const second: ResourceSku = { ...SKU, name: "Standard_A1", size: "A1" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [SKU], nextLink: "https://management.azure.com/subscriptions/sub/providers/Microsoft.Compute/skus?$skiptoken=page2" })
        : json({ value: [second] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.resourceSkusListAll({ subscriptionId: "sub" });
    expect(all.map((entry) => entry.name)).toEqual(["Standard_A0", "Standard_A1"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("resourceSkusListAll rejects a cross-origin nextLink (SSRF)", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.example.com/subscriptions/sub/providers/Microsoft.Compute/skus" })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.resourceSkusListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "nextLink origin mismatch"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.resourceSkusList({ subscriptionId: "sub" })).resolves.toEqual(RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.resourceSkusList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.resourceSkusList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.resourceSkusList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Compute/skus")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.resourceSkusList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in the bearer token", async () => {
    const { fetch } = mockFetch(() => json(RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.resourceSkusList({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.resourceSkusList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes tools for the OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBeGreaterThanOrEqual(1);
    expect(keys).toContain(`GET ${SKUS_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("resource_skus_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "resource_skus_list");
    if (!tool) {
      throw new Error("resource_skus_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", filter: "location eq 'westus'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RESULT));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("location eq 'westus'");
  });

  test("resource_skus_list_all handler returns the flattened SKU list", async () => {
    const { fetch } = mockFetch(() => json(RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("resource_skus_list_all", { subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([SKU]));
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
  });

  test("resource_skus_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("resource_skus_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("resource_skus_list", { subscriptionId: "sub" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RESULT)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
