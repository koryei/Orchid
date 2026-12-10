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

const TAGS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_TEMPLATE = `${TAGS_TEMPLATE}/{tagId}`;

const TAGS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tags";
const TAG_PATH = `${TAGS_PATH}/tagId1`;

const SAMPLE_TAG = {
  id: TAG_PATH,
  name: "tagId1",
  properties: { displayName: "tag1" },
  type: "Microsoft.ApiManagement/service/tags",
};

const SAMPLE_PAGE = { count: 1, value: [SAMPLE_TAG], nextLink: "https://management.azure.com/next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TAGS_TEMPLATE}`,
      `HEAD ${TAG_TEMPLATE}`,
      `GET ${TAG_TEMPLATE}`,
      `PUT ${TAG_TEMPLATE}`,
      `PATCH ${TAG_TEMPLATE}`,
      `DELETE ${TAG_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Tag_ListByService",
      "Tag_GetEntityState",
      "Tag_Get",
      "Tag_CreateOrUpdate",
      "Tag_Update",
      "Tag_Delete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("tagListByService decodes the paged payload and hits the template path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.tagListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TAGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("tagListByService forwards $filter, $top, $skip and scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.tagListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'tag1'",
      top: 10,
      skip: 5,
      scope: "apis",
      apiVersion: "2018-06-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("scope")).toBe("apis");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("tagGet returns the entity and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TAG));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/", subscriptionId: "s/1" });
    const tag = await client.tagGet({ resourceGroupName: "rg one", serviceName: "svc", tagId: "tagId1" });
    expect(tag).toEqual(SAMPLE_TAG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/tags/tagId1")).toBe(true);
  });

  test("tagGetEntityState surfaces the ETag header and status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: 'W/"abc"' } }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const state = await client.tagGetEntityState({ resourceGroupName: "rg1", serviceName: "svc", tagId: "tagId1" });
    expect(state).toEqual({ status: 200, etag: 'W/"abc"' });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("tagCreateOrUpdate sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TAG, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.tagCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      tagId: "tagId1",
      ifMatch: "*",
      body: { properties: { displayName: "tag1" } },
    });
    expect(created).toEqual(SAMPLE_TAG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "tag1" } });
  });

  test("tagUpdate and tagDelete require If-Match and resolve on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.tagUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      tagId: "tagId1",
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    await client.tagDelete({ resourceGroupName: "rg1", serviceName: "svc", tagId: "tagId1", ifMatch: "*" });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.tagListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .tagListByService({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.tagGet({ resourceGroupName: "rg1", serviceName: "svc", tagId: "t" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.tagListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.tagListByService({ resourceGroupName: "rg1", serviceName: "svc" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, missing path params and CRLF header injection", async () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => ftp.buildUrl("/tags")).toThrow("Unsupported protocol");

    const traversal = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      traversal.resolvePath(TAG_TEMPLATE, {
        subscriptionId: "s",
        resourceGroupName: "rg",
        serviceName: "svc",
      })
    ).toThrow("Missing required path parameter");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.tagListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      [
        `GET ${TAGS_TEMPLATE}`,
        `HEAD ${TAG_TEMPLATE}`,
        `GET ${TAG_TEMPLATE}`,
        `PUT ${TAG_TEMPLATE}`,
        `PATCH ${TAG_TEMPLATE}`,
        `DELETE ${TAG_TEMPLATE}`,
      ].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "tag_list_by_service");
    if (!tool) {
      throw new Error("tag_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
  });

  test("tag_create_or_update handler validates the strict body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TAG, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const bad = await server.callTool("tag_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      tagId: "tagId1",
      body: { properties: { displayName: "tag1", extra: true } },
    });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("tag_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      tagId: "tagId1",
      body: { properties: { displayName: "tag1" } },
    });
    expect(good.isError).toBeUndefined();
    expect(calls.at(-1)?.method).toBe("PUT");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("tag_get", { resourceGroupName: "", serviceName: "svc", tagId: "t" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      tagId: "t",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("tag_delete and tag_update handlers resolve to confirmation payloads", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const deleted = await server.callTool("tag_delete", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      tagId: "tagId1",
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    const updated = await server.callTool("tag_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      tagId: "tagId1",
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ updated: true });
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
