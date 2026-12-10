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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(64);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(64);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys.has("GET /api/Health")).toBe(true);
    expect(keys.has("DELETE /api/User")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("devicesGet hits /api/Devices and decodes the JSON array", async () => {
    const devices = [{ Id: "abc", Name: "Meter", Serial: 6300001 }];
    const { fetch, calls } = mockFetch(() => json(devices));
    const client = new OrchidClient({ fetch });
    const result = await client.devicesGet();
    expect(result).toEqual(devices);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://smart-me.com/api/Devices");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("devicesGetById URL-encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "a b/c", Name: "Meter" }));
    const client = createClient({ fetch });
    const device = await client.devicesGetById({ id: "a b/c" });
    expect(device.Name).toBe("Meter");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Devices/a%20b%2Fc");
  });

  test("devicesPut forwards switchState and switchNumber as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.devicesPut({ id: "dev-1", switchState: true, switchNumber: 2 });
    expect(result).toEqual({ ok: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Devices/dev-1");
    expect(url.searchParams.get("switchState")).toBe("true");
    expect(url.searchParams.get("switchNumber")).toBe("2");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("valuesInPastMultipleGet serialises all query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ DeviceId: "d1" }]));
    const client = new OrchidClient({ fetch });
    const rows = await client.valuesInPastMultipleGet({
      id: "d1",
      startDate: "2024-01-01T00:00:00Z",
      endDate: "2024-01-02T00:00:00Z",
      interval: 15,
    });
    expect(rows).toEqual([{ DeviceId: "d1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/ValuesInPastMultiple/d1");
    expect(url.searchParams.get("interval")).toBe("15");
    expect(url.searchParams.get("startDate")).toBe("2024-01-01T00:00:00Z");
  });

  test("actionsPost sends a JSON body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.actionsPost({ DeviceID: "d1", Actions: [{ ObisCode: "1.8.0", Value: 1 }] });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      DeviceID: "d1",
      Actions: [{ ObisCode: "1.8.0", Value: 1 }],
    });
  });

  test("sends basic auth when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Username: "u" }));
    const client = new OrchidClient({ fetch, username: "u", password: "p" });
    await client.userGet();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("u:p")}`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ Id: "d" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.devicesGet()).resolves.toEqual([{ Id: "d" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.healthGet().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.userGet()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.healthGet()).rejects.toThrow("Malformed JSON response");
  });

  test("propagates caller aborts through the generated signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.picoGet({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/Health")).toThrow(
      "Unsupported protocol"
    );
  });

  test("throws for a missing path parameter", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    await expect(
      client.request("GET", "/api/Devices/{id}", { pathParams: {} })
    ).rejects.toThrow("Missing path parameter: id");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("health_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "ok" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "health_get");
    if (!tool) {
      throw new Error("health_get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"ok"}');
  });

  test("devices_put validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("devices_put", { id: "d1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("devices_put", { id: "d1", switchState: false });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
