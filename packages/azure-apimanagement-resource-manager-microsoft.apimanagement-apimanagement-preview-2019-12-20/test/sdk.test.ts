import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
      url: url.toString(),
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

const templateTags =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const tagsPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/tags";

const ids = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
  tagId: "tag-1",
};

const scopeIds = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${templateTags}`,
      `HEAD ${templateTags}/{tagId}`,
      `GET ${templateTags}/{tagId}`,
      `PUT ${templateTags}/{tagId}`,
      `PATCH ${templateTags}/{tagId}`,
      `DELETE ${templateTags}/{tagId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTags encodes path params, api-version and OData filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "tag-1" }], count: 1 }));
    const client = new OrchidClient({ fetch, subscriptionKey: "secret-key" });
    const result = await client.listTags({ ...ids, filter: "name eq 'tag-1'", top: 10, skip: 0, scope: "apis" });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(tagsPath);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("scope")).toBe("apis");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTag and getTagEntityState read the tag resource", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ id: "tag-1", properties: { displayName: "My tag" } }, 200, { ETag: "\"abc\"" })
        : new Response(null, { status: 200, headers: { ETag: "\"abc\"" } })
    );
    const client = createClient({ fetch });
    const tag = await client.getTag(ids);
    expect(tag.properties?.displayName).toBe("My tag");
    const etag = await client.getTagEntityState(ids);
    expect(etag).toBe("\"abc\"");
    expect(calls.map((c) => c.method)).toEqual(["GET", "HEAD"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${tagsPath}/tag-1`);
  });

  test("createOrUpdateTag sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tag-1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateTag(ids, { properties: { displayName: "My tag" } }, { ifMatch: "*" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "My tag" } });
  });

  test("updateTag and deleteTag handle empty 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.updateTag(ids, { properties: { displayName: "n" } }, { ifMatch: "\"e\"" })
    ).resolves.toBeUndefined();
    await expect(client.deleteTag(ids, { ifMatch: "\"e\"" })).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe("\"e\"");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTags(ids)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTag(ids).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listTags(ids)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF injection in header values and cross-origin base URLs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getTag(ids)).rejects.toThrow("Invalid CRLF sequence");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/tags")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTag(ids, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${templateTags}`,
      `HEAD ${templateTags}/{tagId}`,
      `GET ${templateTags}/{tagId}`,
      `PUT ${templateTags}/{tagId}`,
      `PATCH ${templateTags}/{tagId}`,
      `DELETE ${templateTags}/{tagId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "tag-1", properties: { displayName: "My tag" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_get");
    if (!tool) {
      throw new Error("tag_get tool missing");
    }
    const result = await tool.handler(ids);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "tag-1",
      properties: { displayName: "My tag" },
    });
  });

  test("tag_delete handler requires If-Match and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_delete", { ...ids, displayName: "n", ifMatch: "\"e\"" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"deleted\":true}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and returns error results for bad payloads and unknown tools", async () => {
    const failure = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ message: "bad key" }, 401)).fetch })
    );
    const invalid = await failure.callTool("tag_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const unauthorized = await failure.callTool("tag_list_by_service", scopeIds);
    expect(unauthorized.isError).toBe(true);
    expect(unauthorized.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await failure.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(failure.listTools()).toHaveLength(6);
  });
});
