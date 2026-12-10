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

const EXPECTED_ENDPOINTS = [
  "GET /devices",
  "GET /devices/{serial}",
  "GET /user",
  "GET /user/accessTokens",
  "GET /user/devices",
  "POST /user/devices",
  "DELETE /user/devices/{serial}",
  "GET /user/devices/{serial}",
  "DELETE /user/devices/{serial}/remoteConnect",
  "POST /user/devices/{serial}/remoteConnect",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDevices sends the authorization header and fields query", async () => {
    const payload = { devices: [{ serial: "A1", present: true }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.getDevices({ fields: "serial,present" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://openstf.local");
    expect(url.pathname).toBe("/api/v1/devices");
    expect(url.searchParams.get("fields")).toBe("serial,present");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("authorization")).toBe("secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDeviceBySerial encodes the serial into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ device: { serial: "A/B 1" } }));
    const client = createClient({ fetch });
    const result = await client.getDeviceBySerial("A/B 1");
    expect(result.device).toEqual({ serial: "A/B 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/devices/A%2FB%201");
  });

  test("getUser and getUserAccessTokens hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/accessTokens") ? json({ tokens: ["t1", "t2"] }) : json({ user: { email: "a@b.c" } })
    );
    const client = new OrchidClient({ fetch });
    expect(await client.getUser()).toEqual({ user: { email: "a@b.c" } });
    expect(await client.getUserAccessTokens()).toEqual({ tokens: ["t1", "t2"] });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual(["/api/v1/user", "/api/v1/user/accessTokens"]);
  });

  test("addUserDevice posts the JSON payload with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.addUserDevice({ serial: "A1", timeout: 30000 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ serial: "A1", timeout: 30000 });
  });

  test("user device operations use the documented methods and paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/remoteConnect")
        ? json({ remoteConnectUrl: "ws://x", serial: "A1" })
        : json({ device: { serial: "A1" } })
    );
    const client = new OrchidClient({ fetch });
    await client.getUserDevices();
    await client.getUserDeviceBySerial("A1", { fields: "serial" });
    await client.deleteUserDeviceBySerial("A1");
    await client.remoteConnectUserDeviceBySerial("A1");
    await client.remoteDisconnectUserDeviceBySerial("A1");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /api/v1/user/devices",
      "GET /api/v1/user/devices/A1",
      "DELETE /api/v1/user/devices/A1",
      "POST /api/v1/user/devices/A1/remoteConnect",
      "DELETE /api/v1/user/devices/A1/remoteConnect",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ user: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUser()).resolves.toEqual({ user: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser().catch((err: unknown) => err);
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
    await expect(client.getDevices()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUser()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/devices")).toThrow("Unsupported protocol");
    await expect(client.getDeviceBySerial("")).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ user: {} }));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1" });
    await expect(client.getUser()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ user: { email: "a@b.c" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user");
    if (!tool) {
      throw new Error("get_user tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"user\":{\"email\":\"a@b.c\"}}");
  });

  test("remote_connect tool returns the remote connect payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ remoteConnectUrl: "ws://device", serial: "A1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("remote_connect_user_device_by_serial", { serial: "A1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      remoteConnectUrl: "ws://device",
      serial: "A1",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/user/devices/A1/remoteConnect");
  });

  test("add_user_device validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("add_user_device", { serial: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("add_user_device", { serial: "A1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
