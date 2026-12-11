import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  createMcpServer,
  createMcpTools,
  type FetchLike,
  type Scope,
} from "../src/index";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SCOPE: Scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const TAG_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";

const TAG_BASE = `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SCOPE.serviceName}/tags`;

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain(`GET ${TAG_TEMPLATE}/{tagId}/productLinks/{productLinkId}`);
    expect(keys).toContain(`HEAD ${TAG_TEMPLATE}/{tagId}`);
    expect(keys).toContain(`GET ${TAG_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${TAG_TEMPLATE}/{tagId}`);
    expect(keys.filter((k) => k.startsWith("DELETE "))).toHaveLength(4);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tagListByService sends api-version, odata params and If-Match", async () => {
    const payload = { value: [{ name: "tag-a", properties: { displayName: "Tag A" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiVersion: "2023-03-01-preview" });
    const result = await client.tagListByService(SCOPE, {
      filter: "name eq 'tag-a'",
      top: 5,
      skip: 1,
      scope: "apis",
      ifMatch: '"etag-1"',
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TAG_BASE);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag-a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(url.searchParams.get("scope")).toBe("apis");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("tagGetEntityState issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } })
    );
    const client = new OrchidClient({ fetch });
    const etag = await client.tagGetEntityState(SCOPE, "tag-a");
    expect(etag).toBe('W/"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TAG_BASE}/tag-a`);
  });

  test("tagCreateOrUpdate PUTs a JSON body and returns the decoded tag", async () => {
    const created = { name: "tag-a", properties: { displayName: "Tag A" } };
    const { fetch, calls } = mockFetch(() => json(created, 201, { ETag: '"v2"' }));
    const client = createClient({ fetch });
    const result = await client.tagCreateOrUpdate(SCOPE, "tag-a", { properties: { displayName: "Tag A" } });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Tag A" } });
  });

  test("tagUpdate PATCHes with If-Match and tagDelete DELETEs the tag", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: "tag-a", properties: { displayName: "Renamed" } })
        : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.tagUpdate(
      SCOPE,
      "tag-a",
      { properties: { displayName: "Renamed" } },
      { ifMatch: '"v3"' }
    );
    expect(updated.properties?.displayName).toBe("Renamed");
    await client.tagDelete(SCOPE, "tag-a", { ifMatch: '"v3"' });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe('"v3"');
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${TAG_BASE}/tag-a`);
  });

  test("link helpers address the apiLinks, operationLinks and productLinks paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.tagApiLinkListByProduct(SCOPE, "tag-a", { top: 2 });
    await client.tagOperationLinkGet(SCOPE, "tag-a", "op-link-1");
    await client.tagProductLinkCreateOrUpdate(SCOPE, "tag-a", "prod-link-1", {
      properties: { productId: "/products/p1" },
    });
    await client.tagProductLinkDelete(SCOPE, "tag-a", "prod-link-1");
    const paths = calls.map((c) => `${c.method} ${new URL(c.url).pathname}`);
    expect(paths).toEqual([
      `GET ${TAG_BASE}/tag-a/apiLinks`,
      `GET ${TAG_BASE}/tag-a/operationLinks/op-link-1`,
      `PUT ${TAG_BASE}/tag-a/productLinks/prod-link-1`,
      `DELETE ${TAG_BASE}/tag-a/productLinks/prod-link-1`,
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { productId: "/products/p1" } });
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "tag-a" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagGet(SCOPE, "tag-a")).resolves.toEqual({ name: "tag-a" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagGet(SCOPE, "tag-a").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tagGet(SCOPE, "tag-a")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tagGet(SCOPE, "tag-a")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tagGet(SCOPE, "tag-a", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("guards against unsafe protocols, missing path params and CRLF headers", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/tags")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    expect(() => client.tagGet({ ...SCOPE, serviceName: "" }, "tag-a")).toThrow("Missing path parameter");
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(crlf.tagGet(SCOPE, "tag-a")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "tag-a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_list_by_service");
    if (!tool) {
      throw new Error("tag_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"tag-a"}]}');
  });

  test("tag_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_get", { ...SCOPE });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_get", { ...SCOPE, tagId: "tag-a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("tag_delete handler performs the DELETE and reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_delete", { ...SCOPE, tagId: "tag-a", ifMatch: '"v1"' });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deleted":true}');
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
    expect(server.name).toContain("azure-apimanagement");
  });
});
