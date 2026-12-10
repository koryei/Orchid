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
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

const service = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const tag = { ...service, tagId: "tag-1" };

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTags builds the ARM path with api-version and OData paging", async () => {
    const payload = { value: [{ name: "tag-1", properties: { displayName: "first" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const result = await client.listTags({ ...service, filter: "name eq 'tag-1'", top: 10, skip: 0, scope: "apis" });

    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tags"
    );
    expect(call?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'tag-1'");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("scope")).toBe("apis");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getTagEntityState returns the ETag of a HEAD response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = createClient({ fetch });
    const state = await client.getTagEntityState(tag);
    expect(state.etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname.endsWith("/tags/tag-1")).toBe(true);
  });

  test("createOrUpdateTag sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tag-1" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateTag({
      ...tag,
      body: { properties: { displayName: "renamed" } },
      ifMatch: "*",
    });
    expect(created).toEqual({ name: "tag-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
  });

  test("deleteTag resolves on 204 and escapes path segments", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deleteTag({ ...tag, tagId: "tag/with space", ifMatch: "\"v1\"" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname.endsWith("/tags/tag%2Fwith%20space")).toBe(true);
    expect(calls[0]?.headers.get("If-Match")).toBe("\"v1\"");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTags(service)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after retryable failures are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTag(tag).catch((err: unknown) => err);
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
    await expect(client.getTag(tag)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTag(tag)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tags")).toThrow("Unsupported protocol");
    await expect(client.getTag({ ...tag, tagId: "" })).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getTag(tag)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "tag-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_get");
    if (!tool) {
      throw new Error("tag_get tool missing");
    }
    const result = await tool.handler(tag);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"tag-1\"}");
  });

  test("tag_delete validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "conflict" }, 409));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_delete", { ...tag });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_delete", { ...tag, ifMatch: "\"v1\"" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("tag_api_link_create_or_update sends the link body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "link-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_api_link_create_or_update");
    if (!tool) {
      throw new Error("tag_api_link_create_or_update tool missing");
    }
    const result = await tool.handler({ ...tag, apiLinkId: "link-1", body: { properties: { apiId: "api-1" } } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname.endsWith("/tags/tag-1/apiLinks/link-1")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { apiId: "api-1" } });
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
