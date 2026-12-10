import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, TAG_RESOURCES_PATH, createClient, type FetchLike } from "../src/client";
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

const BASE_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${TAG_RESOURCES_PATH}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("TagResource_ListByService");
  });
});

describe("OrchidClient", () => {
  test("listTagResources builds the ARM path and query parameters", async () => {
    const page = { value: [{ name: "api-1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listTagResources({
      ...BASE_PARAMS,
      filter: "name eq 'tag-1'",
      top: 10,
      skip: 2,
    });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tagResources"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listTagResources honours a custom api-version and base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.listTagResources({ ...BASE_PARAMS, apiVersion: "2022-01-01-preview" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith("/arm/subscriptions/sub-1")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2022-01-01-preview");
  });

  test("listTagResources rejects a payload without a value array", async () => {
    const { fetch } = mockFetch(() => json({ count: 0 }));
    const client = new OrchidClient({ fetch });
    const error = await client.listTagResources(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed TagResourceCollection payload");
    }
  });

  test("listTagResources requires every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listTagResources({ ...BASE_PARAMS, serviceName: "  " })).rejects.toThrow(
      "Missing required path parameter: serviceName"
    );
    expect(calls).toHaveLength(0);
  });

  test("listAllTagResources follows nextLink pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "a" }], nextLink: "https://management.azure.com/next-page?api-version=1" })
        : json({ value: [{ name: "b" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllTagResources(BASE_PARAMS);
    expect(all.map((entry) => entry.name)).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe("https://management.azure.com/next-page?api-version=1");
  });

  test("listAllTagResources blocks a cross-origin nextLink", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.test/steal?api-version=1" })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.listAllTagResources(BASE_PARAMS)).rejects.toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTagResources(BASE_PARAMS)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTagResources(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listTagResources(BASE_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTagResources(BASE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listTagResources(BASE_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTagResources(BASE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tagResources")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${TAG_RESOURCES_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_tag_resources handler executes the SDK call", async () => {
    const page = { value: [{ name: "api-1" }] };
    const { fetch, calls } = mockFetch(() => json(page));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_tag_resources");
    if (!tool) {
      throw new Error("list_tag_resources tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(page);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("list_tag_resources validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_tag_resources", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_tag_resources", BASE_PARAMS);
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
