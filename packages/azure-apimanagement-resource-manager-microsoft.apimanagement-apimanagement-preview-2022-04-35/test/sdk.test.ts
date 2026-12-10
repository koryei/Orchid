import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TagTarget,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const target: TagTarget = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  tagId: "tag-1",
};

const tagEntity = { id: "/tags/tag-1", name: "tag-1", properties: { displayName: "Contoso" } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tagListByService sends filters, paging and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [tagEntity], count: 1 }));
    const client = new OrchidClient({ fetch });
    const page = await client.tagListByService({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      filter: "name eq 'tag-1'",
      top: 10,
      skip: 5,
      scope: "apis",
    });
    expect(page.value).toEqual([tagEntity]);
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("GET");
    expect(call.url.host).toBe("management.azure.com");
    expect(call.url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tags"
    );
    expect(call.url.searchParams.get("$filter")).toBe("name eq 'tag-1'");
    expect(call.url.searchParams.get("$top")).toBe("10");
    expect(call.url.searchParams.get("$skip")).toBe("5");
    expect(call.url.searchParams.get("scope")).toBe("apis");
    expect(call.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("tagGetEntityState issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = new OrchidClient({ fetch });
    const state = await client.tagGetEntityState(target);
    expect(state.etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname.endsWith("/tags/tag-1")).toBe(true);
  });

  test("tagGet decodes the tag contract", async () => {
    const { fetch } = mockFetch(() => json(tagEntity));
    const client = createClient({ fetch });
    const tag = await client.tagGet(target);
    expect(tag.properties?.displayName).toBe("Contoso");
  });

  test("tagCreateOrUpdate sends the JSON body with an If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(tagEntity, 201));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const created = await client.tagCreateOrUpdate(target, { properties: { displayName: "Contoso" } }, { ifMatch: "*" });
    expect(created.name).toBe("tag-1");
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("If-Match")).toBe("*");
    expect(call.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ properties: { displayName: "Contoso" } });
  });

  test("tagUpdate uses PATCH and tagDelete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(tagEntity) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.tagUpdate(target, { properties: { displayName: "Renamed" } }, { ifMatch: "\"v1\"" });
    await client.tagDelete(target, { ifMatch: "\"v1\"" });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(tagEntity)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagGet(target)).resolves.toEqual(tagEntity);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "boom" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagGet(target).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "boom" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tagGet(target)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects path traversal and header injection attempts", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.buildUrl(
        "/subscriptions/{subscriptionId}/tags/{tagId}",
        { subscriptionId: "sub-1", tagId: "../../secrets" }
      )
    ).toThrow("Unsafe path parameter");
    const { fetch } = mockFetch(() => json(tagEntity));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    return expect(injected.tagGet(target)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [tagEntity] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_list_by_service");
    if (!tool) {
      throw new Error("tag_list_by_service tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [tagEntity] }));
  });

  test("tag_delete handler reports success and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : json({ message: "missing" }, 404)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("tag_delete", { ...target, ifMatch: "*" });
    expect(ok.isError).toBeUndefined();
    const failure = await server.callTool("tag_delete", { ...target, ifMatch: "*" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("handlers validate input and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json(tagEntity));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
