import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { APIS_BY_TAGS_PATH, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "orchid-rg";
const SERVICE_NAME = "orchid-apim";

const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
const APIS_BY_TAGS_ROUTE = `${SERVICE_PATH}/apisByTags`;

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const TAGGED_APIS = {
  count: 1,
  value: [
    {
      api: {
        id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/apis/echo",
        name: "echo",
        type: "Microsoft.ApiManagement/service/apis",
        properties: {
          displayName: "Echo API",
          description: "Echoes the request body",
          path: "echo",
          serviceUrl: "https://echo.example.test",
          apiRevision: "1",
          isCurrent: true,
        },
      },
      tag: {
        id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/tags/public",
        name: "public",
        properties: { displayName: "public" },
      },
    },
  ],
};

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${APIS_BY_TAGS_PATH}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("apiListByTags hits the apisByTags path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(TAGGED_APIS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiListByTags(SERVICE_PARAMS);
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.tag?.name).toBe("public");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(APIS_BY_TAGS_ROUTE);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards OData filter, paging and includeNotTaggedApis query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.apiListByTags({
      ...SERVICE_PARAMS,
      filter: "name eq 'echo'",
      top: 5,
      skip: 10,
      includeNotTaggedApis: true,
    });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'echo'");
    expect(params?.get("$top")).toBe("5");
    expect(params?.get("$skip")).toBe("10");
    expect(params?.get("includeNotTaggedApis")).toBe("true");
  });

  test("omits optional query parameters when they are not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.apiListByTags(SERVICE_PARAMS);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.has("includeNotTaggedApis")).toBe(false);
  });

  test("resolves a lazy token provider and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.apiListByTags(SERVICE_PARAMS, { apiVersion: "2099-01-01" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(refreshes).toBe(1);
  });

  test("interpolates and percent-encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.apiListByTags({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/apisByTags`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(TAGGED_APIS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiListByTags(SERVICE_PARAMS)).resolves.toEqual(TAGGED_APIS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiListByTags(SERVICE_PARAMS).catch((err: unknown) => err);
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
    await expect(client.apiListByTags(SERVICE_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apiListByTags(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.apiListByTags(SERVICE_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-ms-client": "evil\r\nx-injected: 1" } });
    await expect(client.apiListByTags(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiListByTags(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${APIS_BY_TAGS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_list_by_tags handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TAGGED_APIS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_list_by_tags");
    if (!tool) {
      throw new Error("api_list_by_tags tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TAGGED_APIS));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_list_by_tags", { ...SERVICE_PARAMS, top: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_list_by_tags", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
