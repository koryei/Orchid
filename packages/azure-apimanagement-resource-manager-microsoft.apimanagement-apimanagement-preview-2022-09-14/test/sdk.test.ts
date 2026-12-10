import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  EMPTY_COLLECTION,
  PRODUCTS_BY_TAGS_PATH,
  PRODUCTS_BY_TAGS_TEMPLATE,
  SERVICE_PARAMS,
  SERVICE_PATH,
  TAG_RESOURCE_COLLECTION,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const EXPECTED_ENDPOINTS = [`GET ${PRODUCTS_BY_TAGS_TEMPLATE}`];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("productListByTags sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_RESOURCE_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.productListByTags(SERVICE_PARAMS, {
      top: 10,
      skip: 5,
      filter: "name eq 'public'",
      includeNotTaggedProducts: true,
    });
    expect(result).toEqual(TAG_RESOURCE_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(PRODUCTS_BY_TAGS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'public'");
    expect(call?.url.searchParams.get("includeNotTaggedProducts")).toBe("true");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("productListByTags omits empty list parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(EMPTY_COLLECTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.productListByTags({ ...SERVICE_PARAMS, serviceName: "orchid apim" });
    expect(result).toEqual(EMPTY_COLLECTION);
    expect(refreshes).toBe(1);
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_PATH.replace("orchid-apim", "orchid%20apim")}/productsByTags`);
    expect(calls[0]?.url.searchParams.get("$top")).toBeNull();
    expect(calls[0]?.url.searchParams.get("$filter")).toBeNull();
    expect(calls[0]?.url.searchParams.get("includeNotTaggedProducts")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("per-call apiVersion override wins over the client default", async () => {
    const { fetch, calls } = mockFetch(() => json(EMPTY_COLLECTION));
    const client = new OrchidClient({ fetch, apiVersion: "2021-01-01" });
    await client.productListByTags(SERVICE_PARAMS, {}, { apiVersion: "2022-09-01-preview" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(TAG_RESOURCE_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productListByTags(SERVICE_PARAMS)).resolves.toEqual(TAG_RESOURCE_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productListByTags(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "nope" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.productListByTags(SERVICE_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.productListByTags(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    const badBase = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badBase.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "s" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF sequences injected through headers", async () => {
    const { fetch } = mockFetch(() => json(EMPTY_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.productListByTags(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.productListByTags(SERVICE_PARAMS, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list_by_tags handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_RESOURCE_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_list_by_tags");
    if (!tool) {
      throw new Error("product_list_by_tags tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TAG_RESOURCE_COLLECTION));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("3");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_list_by_tags", { ...SERVICE_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_list_by_tags", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(EMPTY_COLLECTION)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
