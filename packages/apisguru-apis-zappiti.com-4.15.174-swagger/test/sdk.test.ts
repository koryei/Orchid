import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ConnectionDetailsResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const raw = typeof init?.body === "string" ? init.body : "null";
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: JSON.parse(raw) });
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /CheckZappitiService",
      "POST /ConnectionDetails",
      "POST /InstallZappitiService",
      "POST /IsAlive",
      "POST /LastMedia",
      "POST /StartVideo",
      "POST /StartZappitiService",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("isAlive posts JSON to /IsAlive and decodes the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorCode: "None" }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.isAlive();
    expect(result).toEqual({ ErrorCode: "None" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://192.168.1.5:8990/IsAlive");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toEqual({ ApiKey: "client-key" });
  });

  test("connectionDetails returns the full payload from a custom base URL", async () => {
    const payload: ConnectionDetailsResult = {
      AuthKey: "auth",
      Collection: "col",
      Email: "user@example.test",
      ErrorCode: "None",
      ServerIp: "10.0.0.2",
      ServerPort: 8990,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: "http://player.local:8990/" });
    await expect(client.connectionDetails({ ApiKey: "call-key" })).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://player.local:8990");
    expect(url.pathname).toBe("/ConnectionDetails");
    expect(calls[0]?.body).toEqual({ ApiKey: "call-key" });
  });

  test("startVideo forwards the full request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorCode: "Running" }));
    const client = new OrchidClient({ fetch });
    const body = {
      ApiKey: "key",
      AuthKey: "auth",
      Collection: "col",
      Ip: "10.0.0.2",
      MediaId: "media",
      Port: 8990,
    };
    await expect(client.startVideo(body)).resolves.toEqual({ ErrorCode: "Running" });
    expect(calls[0]?.body).toEqual(body);
  });

  test("lastMedia decodes media metadata", async () => {
    const media = { Actors: ["A"], Directors: ["D"], Episode: 2, Season: 1, Title: "T", Runtime: 42 };
    const { fetch } = mockFetch(() => json(media));
    const client = new OrchidClient({ fetch });
    await expect(client.lastMedia()).resolves.toEqual(media);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ErrorCode: "None" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.checkZappitiService()).resolves.toEqual({ ErrorCode: "None" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.startZappitiService().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("retries 502 once and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ ErrorCode: "Running" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.installZappitiService()).resolves.toEqual({ ErrorCode: "Running" });
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.isAlive()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.lastMedia()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ ErrorCode: "None" }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.isAlive()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://player.local" });
    expect(() => client.buildUrl("/IsAlive")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.isAlive({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /CheckZappitiService",
      "POST /ConnectionDetails",
      "POST /InstallZappitiService",
      "POST /IsAlive",
      "POST /LastMedia",
      "POST /StartVideo",
      "POST /StartZappitiService",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("is_alive handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ ErrorCode: "None" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "is_alive");
    if (!tool) {
      throw new Error("is_alive tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ErrorCode\":\"None\"}");
  });

  test("start_video handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("start_video", { Port: "not-a-port" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("start_video", { MediaId: "media" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("connection_details handler returns the decoded payload", async () => {
    const { fetch } = mockFetch(() => json({ Email: "user@example.test", ErrorCode: "None" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("connection_details", { ApiKey: "key" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      Email: "user@example.test",
      ErrorCode: "None",
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
