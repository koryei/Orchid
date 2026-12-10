import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(38);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(38);
    expect(keys).toContain("GET /api/v1/config/receivers/{ID}");
    expect(keys).toContain("PATCH /api/v1/poi/{ID}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getApiVersion hits /api/ and decodes supported versions", async () => {
    const { fetch, calls } = mockFetch(() => json({ versions: ["v1", "v2"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getApiVersion();
    expect(result.versions).toEqual(["v1", "v2"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://demo.waterlinked.com/api/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAbout and getStatus decode typed payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/status")
        ? json({ imu: 2, gps: 3, battery: 90 })
        : json({
            version: "1.0.0 (abc.def)",
            version_short: "1.0.0",
            chipid: "0x123456789",
            product_name: "Underwater GPS",
            hardware_revision: 1,
            product_id: 1,
            variant: "standard",
          })
    );
    const client = createClient({ fetch });
    const about = await client.getAbout();
    const status = await client.getStatus();
    expect(about.product_name).toBe("Underwater GPS");
    expect(status).toEqual({ imu: 2, gps: 3, battery: 90 });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/api/v1/about",
      "/api/v1/about/status",
    ]);
  });

  test("showReceiver substitutes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, x: 0.1, y: 0.2, z: 0.3 }));
    const client = new OrchidClient({ fetch });
    const receiver = await client.showReceiver(7);
    expect(receiver.id).toBe(7);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/config/receivers/7");
  });

  test("modifyReceiver sends a JSON PUT body with the configured content type", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const payload = { id: 1, x: 1.5, y: 2.5, z: 3.5 };
    await client.modifyReceiver(1, payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("createPoi posts the payload and resolves 201 without a body", async () => {
    const { fetch, calls } = mockFetch(() => empty(201));
    const client = new OrchidClient({ fetch });
    const result = await client.createPoi({
      name: "Dive site",
      lat: 63.422,
      lng: 10.424,
      depth: 12.5,
      icon: "flag",
      visible: true,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/poi/");
  });

  test("deletePoi and updatePoi target /api/v1/poi/{ID}", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.deletePoi(3);
    await client.updatePoi(3, {
      name: "Moved",
      lat: 1,
      lng: 2,
      depth: 3,
      icon: "dot",
      visible: false,
    });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "DELETE /api/v1/poi/3",
      "PATCH /api/v1/poi/3",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ success: false }, 429, { "Retry-After": "0" }) : json({ success: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.factoryReset()).resolves.toEqual({ success: true });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: false, error: "busy" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPosition().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ success: false, error: "busy" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "not_found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.showPoi(99)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getWarnings()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPoi({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/")).toThrow(
      "Unsupported protocol"
    );
  });

  test("path traversal cannot escape the configured origin", () => {
    const url = new OrchidClient({ baseUrl: "http://example.test" }).buildUrl(
      "/../../evil.test/api/"
    );
    expect(url.origin).toBe("http://example.test");
    expect(url.pathname).toBe("/evil.test/api/");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ versions: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getApiVersion()).rejects.toThrow("CRLF");
  });

  test("rejects a negative path identifier", async () => {
    const { fetch } = mockFetch(() => json({ id: 1, x: 0, y: 0, z: 0 }));
    const client = new OrchidClient({ fetch });
    await expect(client.showReceiver(-1)).rejects.toThrow("non-negative integer");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(38);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_receivers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 1, x: 0, y: 0, z: 0 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_receivers");
    if (!tool) {
      throw new Error("list_receivers tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":1,"x":0,"y":0,"z":0}]');
  });

  test("show_poi handler passes the id through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: 5, name: "Wreck", lat: 1, lng: 2, depth: 3, icon: "x", visible: true })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("show_poi", { id: 5 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/poi/5");
  });

  test("modify_receiver validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ success: false }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("modify_receiver", { id: 1, body: { id: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("modify_receiver", {
      id: 1,
      body: { id: 1, x: 0, y: 0, z: 0 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("set_north handler requires a numeric heading", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("set_north", { body: { heading: 50 } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("ok");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ heading: 50 });
    const bad = await server.callTool("set_north", { body: { heading: "north" } });
    expect(bad.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(38);
  });
});
