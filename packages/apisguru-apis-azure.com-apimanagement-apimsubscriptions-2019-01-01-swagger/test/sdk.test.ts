import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SubscriptionsClient,
  buildUrl,
  createClient,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { at, mockFetch } from "./etag.patch";

const base = "https://management.azure.com";
const ids = { subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apimService1", sid: "testsub" };

describe("buildUrl", () => {
  test("substitutes path parameters and query values", () => {
    const url = buildUrl(base, "/subscriptions/{subscriptionId}/x", { subscriptionId: "abc" }, { "api-version": "2019-01-01" });
    expect(url).toBe("https://management.azure.com/subscriptions/abc/x?api-version=2019-01-01");
  });

  test("rejects traversal and missing parameters", () => {
    expect(() => sanitizePathParam("../etc/passwd")).toThrow();
    expect(() => buildUrl(base, "/a/{id}", {})).toThrow();
  });

  test("strips CRLF from header values", () => {
    expect(() => sanitizeHeaderValue("a\r\nb")).toThrow();
    expect(sanitizeHeaderValue("ok")).toBe("ok");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("covers all eight operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/regeneratePrimaryKey"
    );
  });
});

describe("SubscriptionsClient", () => {
  test("listSubscriptions issues GET with filter, top, skip and api-version", async () => {
    const mock = mockFetch([{ body: { value: [{ name: "s1" }], nextLink: "n" } }]);
    const client = createClient({ fetch: mock.fetch });
    const res = await client.listSubscriptions({ ...ids, filter: "state eq 'active'", top: 5, skip: 1 });
    expect(res.value?.[0]?.name).toBe("s1");
    const req = at(mock.captured, 0);
    expect(req.method).toBe("GET");
    expect(
      req.url.startsWith(
        `${base}/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/subscriptions?`
      )
    ).toBe(true);
    const parsed = new URL(req.url);
    expect(parsed.searchParams.get("$top")).toBe("5");
    expect(parsed.searchParams.get("$skip")).toBe("1");
    expect(parsed.searchParams.get("api-version")).toBe("2019-01-01");
    expect(req.headers.get("Accept")).toBe("application/json");
  });

  test("getSubscription returns the contract and sends bearer auth", async () => {
    const mock = mockFetch([{ body: { id: "/x", properties: { state: "active" } } }]);
    const client = new SubscriptionsClient({ fetch: mock.fetch, token: "tok" });
    const sub = await client.getSubscription(ids);
    expect(sub.properties?.state).toBe("active");
    const req = at(mock.captured, 0);
    expect(req.method).toBe("GET");
    expect(req.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("deleteSubscription sends DELETE with If-Match header", async () => {
    const mock = mockFetch([{ status: 204 }]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteSubscription(ids);
    const req = at(mock.captured, 0);
    expect(req.method).toBe("DELETE");
    expect(req.headers.get("If-Match")).toBe("*");
  });

  test("updateSubscription sends PATCH with body and If-Match", async () => {
    const mock = mockFetch([{ status: 204 }]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateSubscription({
      ...ids,
      ifMatch: "etag-1",
      notify: true,
      appType: "portal",
      parameters: { properties: { displayName: "renamed" } },
    });
    const req = at(mock.captured, 0);
    expect(req.method).toBe("PATCH");
    expect(req.headers.get("If-Match")).toBe("etag-1");
    expect(req.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(req.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
    expect(new URL(req.url).searchParams.get("notify")).toBe("true");
  });

  test("createOrUpdateSubscription sends PUT and returns the created contract", async () => {
    const mock = mockFetch([{ status: 201, body: { name: "testsub", properties: { state: "submitted" } } }]);
    const client = createClient({ fetch: mock.fetch });
    const created = await client.createOrUpdateSubscription({
      ...ids,
      parameters: { properties: { displayName: "testsub", scope: "/apis" } },
    });
    expect(created.name).toBe("testsub");
    expect(at(mock.captured, 0).method).toBe("PUT");
  });

  test("regeneratePrimaryKey and regenerateSecondaryKey POST to their own paths", async () => {
    const mock = mockFetch([{ status: 204 }, { status: 204 }]);
    const client = createClient({ fetch: mock.fetch });
    await client.regeneratePrimaryKey(ids);
    await client.regenerateSecondaryKey(ids);
    const first = at(mock.captured, 0);
    const second = at(mock.captured, 1);
    expect(first.method).toBe("POST");
    expect(first.url).toContain("/subscriptions/testsub/regeneratePrimaryKey?");
    expect(second.url).toContain("/subscriptions/testsub/regenerateSecondaryKey?");
  });

  test("retries on 429 honouring Retry-After then succeeds", async () => {
    const mock = mockFetch([{ status: 429, headers: { "Retry-After": "1" } }, { body: { name: "ok" } }]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const sub = await client.getSubscription(ids);
    expect(sub.name).toBe("ok");
    expect(mock.captured).toHaveLength(2);
  });

  test("throws ApiError with status on non-retryable failure", async () => {
    const mock = mockFetch([{ status: 400, body: { error: { code: "BadRequest" } } }]);
    const client = createClient({ fetch: mock.fetch });
    let caught: unknown;
    try {
      await client.getSubscription(ids);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(400);
  });

  test("getSubscriptionEntityTag performs a HEAD request and surfaces the ETag", async () => {
    const mock = mockFetch([{ status: 200, headers: { ETag: "v1" } }]);
    const client = createClient({ fetch: mock.fetch });
    const res = await client.getSubscriptionEntityTag(ids);
    expect(at(mock.captured, 0).method).toBe("HEAD");
    expect(res).toEqual({ etag: "v1" });
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    for (const t of MCP_TOOLS) {
      expect(typeof t.handler).toBe("function");
      expect(t.inputSchema.safeParse({}).success).toBe(false);
      expect(t.path.startsWith("/subscriptions/")).toBe(true);
    }
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(8);
  });

  test("handlers execute against the SDK client", async () => {
    const mock = mockFetch([{ body: { value: [] } }, { body: { name: "testsub" } }, { status: 204 }]);
    const tools = createMcpTools(new SubscriptionsClient({ fetch: mock.fetch }));
    const list = tools.find((t) => t.name === "subscription_list");
    const get = tools.find((t) => t.name === "subscription_get");
    const del = tools.find((t) => t.name === "subscription_delete");
    if (!list || !get || !del) throw new Error("expected MCP tools to exist");

    const listResult = (await list.handler(list.inputSchema.parse(ids))) as { value: unknown[] };
    expect(listResult.value).toEqual([]);
    const getResult = (await get.handler(get.inputSchema.parse(ids))) as { name: string };
    expect(getResult.name).toBe("testsub");
    const delResult = (await del.handler(del.inputSchema.parse(ids))) as { deleted: boolean };
    expect(delResult.deleted).toBe(true);
    expect(mock.captured.map((r) => r.method)).toEqual(["GET", "GET", "DELETE"]);
  });

  test("rejects invalid input at the schema boundary", () => {
    const update = MCP_TOOLS.find((t) => t.name === "subscription_update");
    if (!update) throw new Error("expected subscription_update tool");
    const parsed = update.inputSchema.safeParse({ ...ids, parameters: {} });
    expect(parsed.success).toBe(false);
  });
});
