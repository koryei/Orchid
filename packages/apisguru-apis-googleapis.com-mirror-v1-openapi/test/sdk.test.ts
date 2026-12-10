import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MirrorClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TimelineItem,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const sampleItem: TimelineItem = {
  id: "item-1",
  title: "Hello Glass",
  text: "Plain text",
  kind: "mirror#timelineItem",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /accounts/{userToken}/{accountType}/{accountName}",
      "GET /contacts",
      "POST /contacts",
      "DELETE /contacts/{id}",
      "GET /contacts/{id}",
      "PATCH /contacts/{id}",
      "PUT /contacts/{id}",
      "GET /locations",
      "GET /locations/{id}",
      "GET /settings/{id}",
      "GET /subscriptions",
      "POST /subscriptions",
      "DELETE /subscriptions/{id}",
      "PUT /subscriptions/{id}",
      "GET /timeline",
      "POST /timeline",
      "DELETE /timeline/{id}",
      "GET /timeline/{id}",
      "PATCH /timeline/{id}",
      "PUT /timeline/{id}",
      "GET /timeline/{itemId}/attachments",
      "POST /timeline/{itemId}/attachments",
      "DELETE /timeline/{itemId}/attachments/{attachmentId}",
      "GET /timeline/{itemId}/attachments/{attachmentId}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("mirror."))).toBe(true);
  });
});

describe("MirrorClient", () => {
  test("listTimeline hits /timeline with filters and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ kind: "mirror#timeline", items: [sampleItem], nextPageToken: "next" })
    );
    const client = new MirrorClient({ fetch });
    const result = await client.listTimeline({
      bundleId: "bundle-1",
      includeDeleted: true,
      maxResults: 5,
      orderBy: "writeTime",
      pageToken: "token",
      pinnedOnly: false,
      sourceItemId: "src-1",
    });
    expect(result.items?.[0]?.title).toBe("Hello Glass");
    expect(result.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/mirror/v1/timeline");
    expect(url.searchParams.get("bundleId")).toBe("bundle-1");
    expect(url.searchParams.get("includeDeleted")).toBe("true");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("orderBy")).toBe("writeTime");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(url.searchParams.get("pinnedOnly")).toBe("false");
    expect(url.searchParams.get("sourceItemId")).toBe("src-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("common Google parameters and bearer auth are applied", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "mirror#contacts", items: [] }));
    const client = createClient({
      fetch,
      accessToken: "test-token",
      defaults: { prettyPrint: false, quotaUser: "user-1" },
    });
    await client.listContacts({ alt: "json", fields: "items(id)", key: "api-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/mirror/v1/contacts");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("items(id)");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("insertTimelineItem posts a JSON body to /timeline", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleItem));
    const client = new MirrorClient({ fetch });
    const created = await client.insertTimelineItem({ title: "Hi", text: "Body" });
    expect(created.id).toBe("item-1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/mirror/v1/timeline");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Hi", text: "Body" });
  });

  test("attachment paths resolve nested item and attachment ids", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/attachments") && url.searchParams.toString() === ""
        ? json({ kind: "mirror#attachmentsList", items: [{ id: "att-1" }] })
        : json({ id: "att-1", contentType: "image/jpeg" })
    );
    const client = new MirrorClient({ fetch });
    const list = await client.listAttachments("item-1");
    expect(list.items?.[0]?.id).toBe("att-1");
    const single = await client.getAttachment("item-1", "att-1");
    expect(single.contentType).toBe("image/jpeg");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/mirror/v1/timeline/item-1/attachments",
      "/mirror/v1/timeline/item-1/attachments/att-1",
    ]);
  });

  test("account insert encodes all three path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ features: ["a"] }));
    const client = new MirrorClient({ fetch });
    await client.insertAccount("user-1", "com.google", "someone@example.com", {
      features: ["a"],
      password: "secret",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/mirror/v1/accounts/user-1/com.google/someone%40example.com");
    expect(calls[0]?.method).toBe("POST");
  });

  test("update and patch verbs are preserved for every mutable resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x" }));
    const client = new MirrorClient({ fetch });
    await client.patchContact("c1", { displayName: "A" });
    await client.updateContact("c1", { displayName: "B" });
    await client.updateSubscription("s1", { callbackUrl: "https://example.test/hook" });
    await client.patchTimelineItem("t1", { title: "C" });
    await client.updateTimelineItem("t1", { title: "D" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "PATCH /mirror/v1/contacts/c1",
      "PUT /mirror/v1/contacts/c1",
      "PUT /mirror/v1/subscriptions/s1",
      "PATCH /mirror/v1/timeline/t1",
      "PUT /mirror/v1/timeline/t1",
    ]);
  });

  test("delete operations resolve without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new MirrorClient({ fetch });
    await client.deleteContact("c1");
    await client.deleteSubscription("s1");
    await client.deleteTimelineItem("t1");
    await client.deleteAttachment("t1", "a1");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /mirror/v1/contacts/c1",
      "DELETE /mirror/v1/subscriptions/s1",
      "DELETE /mirror/v1/timeline/t1",
      "DELETE /mirror/v1/timeline/t1/attachments/a1",
    ]);
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new MirrorClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getContact("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getLocation("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/contacts/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new MirrorClient({ baseUrl: "ftp://example.test" }).buildUrl("/contacts")).toThrow(
      "Unsupported protocol"
    );
    const client = new MirrorClient({ baseUrl: "https://example.test/mirror/v1/" });
    expect(client.buildUrl("/contacts").toString()).toBe("https://example.test/mirror/v1/contacts");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new MirrorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContacts()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new MirrorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTimeline().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new MirrorClient({ fetch, maxRetries: 3 });
    await expect(client.getTimelineItem("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MirrorClient({ fetch, maxRetries: 0 });
    await expect(client.listSubscriptions()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MirrorClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getSetting("locale", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new MirrorClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listLocations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("timeline_list handler executes the SDK call with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [sampleItem] }));
    const tools = createMcpTools(new MirrorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "timeline_list");
    if (!tool) {
      throw new Error("timeline_list tool missing");
    }
    const result = await tool.handler({ maxResults: 3, orderBy: "displayTime" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").items[0].id).toBe("item-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("3");
    expect(url.searchParams.get("orderBy")).toBe("displayTime");
  });

  test("timeline_insert validates the body and posts it", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleItem));
    const server = createMcpServer(new MirrorClient({ fetch }));
    const invalid = await server.callTool("timeline_insert", { body: { unknownField: 1 } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("timeline_insert", { body: { title: "New" } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "New" });
  });

  test("path traversal input is rejected before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new MirrorClient({ fetch }));
    const result = await server.callTool("timeline_attachments_get", {
      itemId: "item-1",
      attachmentId: "../secret",
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new MirrorClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("subscriptions_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new MirrorClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-mirror-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
