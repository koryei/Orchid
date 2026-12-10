import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const SERVICE_PATH =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/productsByTags";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("productListByTags resolves path parameters and hits management.azure.com", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "starter", properties: { displayName: "Starter" } }], count: 1 })
    );
    const client = new OrchidClient({ fetch, token: "test-token" });
    const page = await client.productListByTags({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg-orchid",
      serviceName: "apim-orchid",
    });
    expect(page.count).toBe(1);
    expect(page.value?.[0]?.name).toBe("starter");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("forwards OData filter, paging and untagged flags as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2022-04-01-preview" });
    await client.productListByTags({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg-orchid",
      serviceName: "apim-orchid",
      filter: "name eq 'starter'",
      top: 10,
      skip: 5,
      includeNotTaggedProducts: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'starter'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("includeNotTaggedProducts")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("per-call api version overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.productListByTags({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg-orchid",
      serviceName: "apim-orchid",
      apiVersion: "2023-05-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
  });

  test("uses an async token provider for the bearer header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, getToken: async () => "refreshed-token" });
    await client.productListByTags({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg-orchid",
      serviceName: "apim-orchid",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer refreshed-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.productListByTags({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "rg-orchid",
        serviceName: "apim-orchid",
      })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .productListByTags({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "rg-orchid",
        serviceName: "apim-orchid",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.productListByTags({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "rg-orchid",
        serviceName: "apim-orchid",
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.productListByTags({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "rg-orchid",
        serviceName: "apim-orchid",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.productListByTags(
        {
          subscriptionId: SUBSCRIPTION,
          resourceGroupName: "rg-orchid",
          serviceName: "apim-orchid",
        },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUBSCRIPTION })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() =>
      safe.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}")).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list_by_tags handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "unlimited" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_list_by_tags");
    if (!tool) {
      throw new Error("product_list_by_tags tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg-orchid",
      serviceName: "apim-orchid",
      top: 1,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"unlimited\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_list_by_tags", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg orchid",
      serviceName: "apim-orchid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_list_by_tags", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg-orchid",
      serviceName: "apim-orchid",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
