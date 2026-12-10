import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  pathParams,
  type FetchLike,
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
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(111);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /androidpublisher/v3/applications/{packageName}/edits")).toBe(true);
    expect(keys.has("DELETE /androidpublisher/v3/{name}")).toBe(true);
    expect(keys.has("GET /androidpublisher/v3/{name}")).toBe(true);
    expect(keys.has("PATCH /androidpublisher/v3/{name}")).toBe(true);
  });

  test("path helpers extract and substitute template parameters", () => {
    const template = "/androidpublisher/v3/applications/{packageName}/edits/{editId}/tracks/{track}";
    expect(pathParams(template)).toEqual(["packageName", "editId", "track"]);
    expect(fillPath(template, { packageName: "com.example", editId: "e1", track: "production" })).toBe(
      "/androidpublisher/v3/applications/com.example/edits/e1/tracks/production"
    );
    expect(() => fillPath(template, { packageName: "com.example" })).toThrow("Missing path parameter: editId");
  });
});

describe("OrchidClient", () => {
  test("edits.insert posts JSON to the edits collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "edit-1", expiryTimeSeconds: "99" }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.callOperation("androidpublisher.edits.insert", {
      path: { packageName: "com.example.app" },
      body: {},
    });
    expect(result).toEqual({ id: "edit-1", expiryTimeSeconds: "99" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.example.app/edits"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{}");
  });

  test("inappproducts.batchGet repeats array query params (explode form)", async () => {
    const { fetch, calls } = mockFetch(() => json({ inappproduct: [] }));
    const client = createClient({ fetch });
    await client.call("GET", "/androidpublisher/v3/applications/{packageName}/inappproducts:batchGet", {
      path: { packageName: "com.example.app" },
      query: { sku: ["sku1", "sku2"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/androidpublisher/v3/applications/com.example.app/inappproducts:batchGet");
    expect(url.searchParams.getAll("sku")).toEqual(["sku1", "sku2"]);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("numeric and string path parameters are encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ variantId: 3 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.callOperation("androidpublisher.systemapks.variants.get", {
      path: { packageName: "com.example/app", versionCode: 42, variantId: 3 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/androidpublisher/v3/applications/com.example%2Fapp/systemApks/42/variants/3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("GET", "/androidpublisher/v3/applications/{packageName}/reviews", { path: { packageName: "a" } })
    ).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("DELETE", "/androidpublisher/v3/{name}", { path: { name: "developers/1/users/a@b.c" } })
      .catch((err: unknown) => err);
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
    await expect(
      client.callOperation("androidpublisher.users.list", { path: { parent: "developers/1" } })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("GET", "/androidpublisher/v3/applications/{packageName}/reviews", { path: { packageName: "a" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("empty successful bodies resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("POST", "/androidpublisher/v3/applications/{packageName}/orders/{orderId}:refund", {
        path: { packageName: "a", orderId: "o1" },
      })
    ).resolves.toBeUndefined();
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("GET", "/androidpublisher/v3/{parent}/users", {
        path: { parent: "developers/1" },
        options: { signal: controller.signal },
      })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.call("GET", "/androidpublisher/v3/{name}", { path: { name: "n" } })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("reviews.list handler executes the SDK call with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ reviews: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "androidpublisher.reviews.list");
    if (!tool) {
      throw new Error("reviews.list tool missing");
    }
    const result = await tool.handler({ path: { packageName: "com.example" }, query: { maxResults: 10 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"reviews":[]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.pathname).toBe("/androidpublisher/v3/applications/com.example/reviews");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("androidpublisher_edits_get", {
      path: { packageName: "a" },
      query: { nested: { a: 1 } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("androidpublisher_edits_get", { path: { packageName: "a", editId: "e" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("HTTP 401");
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
