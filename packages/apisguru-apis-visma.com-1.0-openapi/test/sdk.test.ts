import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames, toolName } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("endpoint manifest", () => {
  test("is non-empty and has unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/")).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("builds same-origin URLs and substitutes path parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/v1/activities/{guid}", { guid: "abc 123" }, { rowCount: 5 });
    expect(url.origin).toBe("https://api.severa.visma.com");
    expect(url.pathname).toBe("/rest-api/v1/activities/abc%20123");
    expect(url.searchParams.get("rowCount")).toBe("5");
  });

  test("repeats array query parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/v1/customers", {}, { numbers: [1, 2], isActive: true, empty: "" });
    expect(url.searchParams.getAll("numbers")).toEqual(["1", "2"]);
    expect(url.searchParams.get("isActive")).toBe("true");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("rejects missing path parameters and non-http protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/activities/{guid}")).toThrow("Missing path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/heartbeat/server")).toThrow("Unsupported protocol");
  });

  test("performs a GET request with headers and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json([{ guid: "1", name: "Server" }]));
    const client = createClient({ fetch, headers: { Client_Id: "client-id" } });
    const result = await client.request("GET", "/heartbeat/server");
    expect(result).toEqual([{ guid: "1", name: "Server" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.severa.visma.com/rest-api/heartbeat/server");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Client_Id")).toBe("client-id");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends a JSON body for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ guid: "9" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.request("POST", "/v1/activityparticipants", {
      body: { activityGuid: "a", contactGuid: "c" },
    });
    expect(result).toEqual({ guid: "9" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ activityGuid: "a", contactGuid: "c" }));
  });

  test("call() dispatches by operation id and rejects unknown ids", async () => {
    const first = SDK_ENDPOINTS[0];
    if (!first) {
      throw new Error("endpoint manifest is empty");
    }
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.call(first.operationId);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe(first.method);
    await expect(client.call("Does_Not_Exist")).rejects.toThrow("Unknown operationId");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/heartbeat/server")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/heartbeat/database").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request("GET", "/heartbeat/authorized")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/heartbeat/server")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.request("GET", "/heartbeat/server", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.request("GET", "/heartbeat/server", { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("requires path parameters declared in the path template", () => {
    expect(pathParamNames("/v1/customers/{customerGuid}/projects")).toEqual(["customerGuid"]);
    const tool = MCP_TOOLS.find((entry) => entry.path.includes("{") && entry.method === "GET");
    if (!tool) {
      throw new Error("no parameterised GET endpoint found");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
  });

  test("tool name generation is deterministic snake_case", () => {
    expect(toolName("HeartBeat_GetServerStatus")).toBe("heart_beat_get_server_status");
    expect(toolName("Activities_GetActivities")).toBe("activities_get_activities");
  });

  test("handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ isAlive: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.method === "GET" && !entry.path.includes("{"));
    if (!tool) {
      throw new Error("no parameterless GET tool");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ isAlive: true }));
    expect(calls).toHaveLength(1);
  });

  test("handler forwards path params and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.path.includes("{"));
    if (!tool) {
      throw new Error("no parameterised tool");
    }
    const names = pathParamNames(tool.path);
    const pathParams: Record<string, string> = {};
    for (const name of names) {
      pathParams[name] = "id-1";
    }
    const failure = await server.callTool(tool.name, { pathParams });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.url.includes("/id-1")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
