import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/subscriptions",
      "POST /v1/subscriptions",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:reactivate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("workspaceevents.subscriptions."))).toBe(
      true
    );
  });
});

describe("path expansion", () => {
  test("keeps resource-name slashes and encodes segments", () => {
    expect(expandPath("/v1/{name}", { name: "subscriptions/abc" })).toBe("/v1/subscriptions/abc");
    expect(expandPath("/v1/{name}:reactivate", { name: "subscriptions/a b" })).toBe(
      "/v1/subscriptions/a%20b:reactivate"
    );
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("OrchidClient", () => {
  test("listSubscriptions forwards filter and paging query params", async () => {
    const payload = { subscriptions: [{ name: "subscriptions/s1" }], nextPageToken: "n1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listSubscriptions({ filter: "event_types:\"x\"", pageSize: 10 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://workspaceevents.googleapis.com");
    expect(url.pathname).toBe("/v1/subscriptions");
    expect(url.searchParams.get("filter")).toBe("event_types:\"x\"");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createSubscription posts a JSON body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: false }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const op = await client.createSubscription({
      validateOnly: true,
      body: {
        eventTypes: ["google.workspace.chat.message.v1.created"],
        targetResource: "//chat.googleapis.com/spaces/s",
      },
    });
    expect(op.name).toBe("operations/op1");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      eventTypes: ["google.workspace.chat.message.v1.created"],
      targetResource: "//chat.googleapis.com/spaces/s",
    });
    expect(new URL(call?.url ?? "").searchParams.get("validateOnly")).toBe("true");
  });

  test("getSubscription expands the resource name path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subscriptions/s1", state: "ACTIVE" }));
    const client = new OrchidClient({ fetch });
    const sub = await client.getSubscription({ name: "subscriptions/s1" });
    expect(sub.state).toBe("ACTIVE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/subscriptions/s1");
    expect(calls[0]?.body).toBeNull();
  });

  test("deleteSubscription sends allowMissing, etag and validateOnly", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new OrchidClient({ fetch });
    await client.deleteSubscription({ name: "subscriptions/s1", allowMissing: true, etag: "e1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/subscriptions/s1");
    expect(url.searchParams.get("allowMissing")).toBe("true");
    expect(url.searchParams.get("etag")).toBe("e1");
    expect(url.searchParams.get("validateOnly")).toBeNull();
  });

  test("patchSubscription sends updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new OrchidClient({ fetch });
    await client.patchSubscription({
      name: "subscriptions/s1",
      updateMask: "ttl",
      body: { ttl: "600s" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("ttl");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ttl: "600s" });
  });

  test("reactivateSubscription posts to the custom verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new OrchidClient({ fetch });
    await client.reactivateSubscription({ name: "subscriptions/s1", body: {} });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/subscriptions/s1:reactivate");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ subscriptions: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSubscriptions()).resolves.toEqual({ subscriptions: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getSubscription({ name: "subscriptions/s1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listSubscriptions()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSubscriptions()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSubscriptions({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/subscriptions")
    ).toThrow("Unsupported protocol");
  });

  test("blocks CRLF header injection before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listSubscriptions()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1/subscriptions",
      "POST /v1/subscriptions",
      "GET /v1/{name}",
      "DELETE /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:reactivate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "subscriptions/s1", uid: "u1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_subscription");
    if (!tool) {
      throw new Error("get_subscription tool missing");
    }
    const result = await tool.handler({ name: "subscriptions/s1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "subscriptions/s1", uid: "u1" });
  });

  test("list_subscriptions validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_subscriptions", { pageSize: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_subscriptions", { filter: "event_types:\"x\"" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_subscription handler passes the body through", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op2" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_subscription", {
      body: {
        eventTypes: ["google.workspace.chat.message.v1.created"],
        notificationEndpoint: { pubsubTopic: "projects/p/topics/t" },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").notificationEndpoint.pubsubTopic).toBe(
      "projects/p/topics/t"
    );
  });

  test("delete_subscription handler calls the templated DELETE endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_subscription", { name: "subscriptions/s9" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/subscriptions/s9");
  });

  test("reactivate_subscription handler rejects a malformed resource name", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("reactivate_subscription", { name: "" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("name")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
