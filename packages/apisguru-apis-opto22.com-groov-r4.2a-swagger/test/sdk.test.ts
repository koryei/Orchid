import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroovInfo,
  type TagDefinition,
  type User,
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

const info: GroovInfo = {
  currentApiVersion: 1,
  minimumApiVersion: 1,
  groovAdminVersion: "4.2a",
  groovBoxDescription: "GROOV-AR1",
  groovNodeRedVersion: "1.0",
  isGroovBox: true,
  isGroovBoxSetup: true,
  isLicenseValid: true,
  licenseType: "VALID",
  shouldShowTrialDialog: false,
  timezoneName: "UTC",
  timezoneOffset: 0,
  trialPeriodExpiration: 0,
  warVersion: "4.2a",
};

const user: User = {
  id: 7,
  username: "admin",
  email: "admin@example.test",
  role: "admin",
  apiKey: "secret-key",
  groups: [1, 2],
  needsPasswordChange: false,
};

const expectedEndpoints = [
  "GET /info",
  "GET /v1/data-store/devices",
  "GET /v1/data-store/devices/{id}/tags",
  "POST /v1/data-store/read",
  "GET /v1/data-store/read/{id}",
  "GET /v1/data-store/tags",
  "POST /v1/data-store/write/{id}",
  "GET /v1/logging/groovLogs.json",
  "GET /v1/logging/groovLogs.txt",
  "GET /whoami",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(expectedEndpoints);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("groovInfo hits /info without an API key", async () => {
    const { fetch, calls } = mockFetch(() => json(info));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.groovInfo();
    expect(result).toEqual(info);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://opto22.com/api/info");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("whoAmI sends the api_key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(user));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.whoAmI();
    expect(result).toEqual(user);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/whoami");
    expect(url.searchParams.get("api_key")).toBe("client-key");
  });

  test("listDeviceTags interpolates the path id and honours a per-call key", async () => {
    const tags: TagDefinition[] = [{ id: 1, deviceId: 3, name: "temperature", dataType: "float" }];
    const { fetch, calls } = mockFetch(() => json(tags));
    const client = new OrchidClient({ fetch, baseUrl: "https://groov.example.test/api" });
    const result = await client.listDeviceTags(3, { apiKey: "call-key" });
    expect(result).toEqual(tags);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/data-store/devices/3/tags");
    expect(url.searchParams.get("api_key")).toBe("call-key");
  });

  test("readTag forwards index and count query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ valueType: "float", value: 21.5 }));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const result = await client.readTag(9, { index: 2, count: 4 });
    expect(result).toEqual({ valueType: "float", value: 21.5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/data-store/read/9");
    expect(url.searchParams.get("index")).toBe("2");
    expect(url.searchParams.get("count")).toBe("4");
  });

  test("batchReadTags posts the tag references as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json([{ valueType: "integer", value: 5 }]));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const result = await client.batchReadTags([{ id: 1 }, { id: 2, index: 1, count: 3 }]);
    expect(result).toEqual([{ valueType: "integer", value: 5 }]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('[{"id":1},{"id":2,"index":1,"count":3}]');
  });

  test("writeTag sends the value and index as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ valueType: "string", value: "on" }));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.writeTag(4, true, { index: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/api/v1/data-store/write/4");
    expect(url.searchParams.get("value")).toBe("true");
    expect(url.searchParams.get("index")).toBe("1");
  });

  test("downloadLogText returns the raw text body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("line one\nline two", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const log = await client.downloadLogText({ minimumLogLevel: "WARN", lastTimestamp: 1000, filter: "boom" });
    expect(log).toBe("line one\nline two");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/logging/groovLogs.txt");
    expect(url.searchParams.get("minimum-log-level")).toBe("WARN");
    expect(url.searchParams.get("last-timestamp")).toBe("1000");
    expect(url.searchParams.get("filter")).toBe("boom");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(user)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.whoAmI()).resolves.toEqual(user);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDevices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAllTags()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.groovInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDevices({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json(info));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc\r\nInjected: 1" } });
    await expect(client.groovInfo()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/info")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(expectedEndpoints);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("groov_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(info));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "groov_info");
    if (!tool) {
      throw new Error("groov_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(info));
  });

  test("write_tag handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("write_tag", { id: 1, value: { nested: true } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("write_tag", { id: 1, value: "on" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("batch_read_tags handler posts the provided tags", async () => {
    const { fetch, calls } = mockFetch(() => json([{ valueType: "boolean", value: true }]));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "k" }));
    const result = await server.callTool("batch_read_tags", { tags: [{ id: 5, count: 2 }] });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBe('[{"id":5,"count":2}]');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(expectedEndpoints.length);
  });
});
