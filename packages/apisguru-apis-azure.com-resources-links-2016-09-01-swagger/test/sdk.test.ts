import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ResourceLink,
  type ResourceLinkResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const LINK_ID =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/myGroup/Microsoft.Web/sites/mySite" +
  "/Microsoft.Resources/links/myLink";

const LINK: ResourceLink = {
  id: LINK_ID,
  name: "myLink",
  properties: { sourceId: "/subscriptions/s/resourceGroups/g/Microsoft.Web/sites/a", targetId: "/subscriptions/s/resourceGroups/g/Microsoft.Web/sites/b" },
  type: { resourceType: "Microsoft.Resources/links" },
};

const LINK_RESULT: ResourceLinkResult = { value: [LINK], nextLink: "https://example.test/next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Resources/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/links",
      "DELETE /{linkId}",
      "GET /{linkId}",
      "PUT /{linkId}",
      "GET /{scope}/providers/Microsoft.Resources/links",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Resources/links/read", display: { provider: "Microsoft Resources" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Resources/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("resourceLinksListAtSubscription interpolates the subscription and forwards the filter", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK_RESULT));
    const client = createClient({ fetch });
    const result = await client.resourceLinksListAtSubscription({
      subscriptionId: "sub id",
      filter: "targetId eq '/subscriptions/s'",
    });
    expect(result).toEqual(LINK_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Resources/links");
    expect(url.searchParams.get("$filter")).toBe("targetId eq '/subscriptions/s'");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("resourceLinksGet keeps the ARM link ID slashes and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.resourceLinksGet({ linkId: LINK_ID });
    expect(result).toEqual(LINK);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LINK_ID);
  });

  test("resourceLinksCreateOrUpdate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.resourceLinksCreateOrUpdate({
      linkId: LINK_ID,
      body: { properties: { targetId: "/subscriptions/s/resourceGroups/g/Microsoft.Web/sites/b" } },
    });
    expect(result.name).toBe("myLink");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { targetId: "/subscriptions/s/resourceGroups/g/Microsoft.Web/sites/b" },
    });
  });

  test("resourceLinksDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.resourceLinksDelete({ linkId: LINK_ID });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LINK_ID);
  });

  test("resourceLinksListAtSourceScope appends the provider path to the scope", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.resourceLinksListAtSourceScope({
      scope: "/subscriptions/s/resourceGroups/myGroup",
      filter: "atScope()",
    });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/s/resourceGroups/myGroup/providers/Microsoft.Resources/links");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LINK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.resourceLinksGet({ linkId: LINK_ID })).resolves.toEqual(LINK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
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
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, traversal segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Resources/operations")).toThrow("Unsupported protocol");
    expect(() => client.resourceLinksGet({ linkId: "" })).toThrow("Missing required path parameter");
    expect(() => client.resourceLinksGet({ linkId: "/subscriptions/../../etc/passwd" })).toThrow(
      "Invalid path traversal segment"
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /providers/Microsoft.Resources/operations");
    expect(keys).toContain("PUT /{linkId}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.Resources/links");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Resources/links/write" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("resource_links_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("resource_links_get", { linkId: 42 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("resource_links_get", { linkId: LINK_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("resource_links_list_at_source_scope returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LINK_RESULT)).fetch }));
    const ok = await server.callTool("resource_links_list_at_source_scope", {
      scope: "/subscriptions/s/resourceGroups/myGroup",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LINK_RESULT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("resource_links_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "resource_links_delete");
    if (!tool) {
      throw new Error("resource_links_delete tool missing");
    }
    const result = await tool.handler({ linkId: LINK_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("resource_links_create_or_update forwards the body through the MCP handler", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("resource_links_create_or_update", {
      linkId: LINK_ID,
      body: { properties: { targetId: "/subscriptions/s/resourceGroups/g/Microsoft.Web/sites/b" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LINK));
    expect(calls[0]?.method).toBe("PUT");
  });
});
