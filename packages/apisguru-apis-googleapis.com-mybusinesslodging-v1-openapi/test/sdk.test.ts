import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type Lodging } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const LODGING: Lodging = {
  name: "locations/123/lodging",
  metadata: { updateTime: "2024-01-01T00:00:00Z" },
  property: { roomsCount: 42 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}:getGoogleUpdated",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLodging hits GET /v1/{name} with readMask and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(LODGING));
    const client = new OrchidClient({ fetch, apiKey: "k-123" });
    const result = await client.getLodging({ name: "locations/123/lodging", readMask: "*" });
    expect(result).toEqual(LODGING);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://mybusinesslodging.googleapis.com");
    expect(url.pathname).toBe("/v1/locations/123/lodging");
    expect(url.searchParams.get("readMask")).toBe("*");
    expect(url.searchParams.get("key")).toBe("k-123");
  });

  test("updateLodging sends PATCH with JSON body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json(LODGING));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const result = await client.updateLodging({
      name: "locations/123/lodging",
      updateMask: "property",
      body: { name: "locations/123/lodging", property: { roomsCount: 42 } },
    });
    expect(result).toEqual(LODGING);
    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1/locations/123/lodging");
    expect(url.searchParams.get("updateMask")).toBe("property");
    expect(url.searchParams.get("access_token")).toBe("token-abc");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      name: "locations/123/lodging",
      property: { roomsCount: 42 },
    });
  });

  test("getGoogleUpdatedLodging targets the custom method suffix", async () => {
    const payload = { diffMask: "property", lodging: LODGING };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getGoogleUpdatedLodging({ name: "locations/9/lodging", readMask: "property" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/locations/9/lodging:getGoogleUpdated");
    expect(url.searchParams.get("readMask")).toBe("property");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json(LODGING)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLodging({ name: "locations/1/lodging" })).resolves.toEqual(LODGING);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLodging({ name: "locations/1/lodging" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLodging({ name: "locations/1/lodging" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLodging({ name: "locations/1/lodging" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLodging({ name: "locations/1/lodging" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json(LODGING));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getLodging({ name: "locations/1/lodging" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v1/{name}", "PATCH /v1/{name}", "GET /v1/{name}:getGoogleUpdated"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("locations_get_lodging handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LODGING));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "locations_get_lodging");
    if (!tool) {
      throw new Error("locations_get_lodging tool missing");
    }
    const result = await tool.handler({ name: "locations/7/lodging", readMask: "*" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(LODGING);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations/7/lodging");
  });

  test("update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("locations_update_lodging", { name: "not-a-name", body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("locations_update_lodging", {
      name: "locations/3/lodging",
      body: { name: "locations/3/lodging" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("getGoogleUpdated tool returns the diff payload and unknown tools error", async () => {
    const payload = { diffMask: "metadata", lodging: LODGING };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("locations_lodging_get_google_updated", { name: "locations/5/lodging" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
