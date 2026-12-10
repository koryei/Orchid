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

const SUB = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}";
const SERVER_PATH = `/subscriptions/${SUB}/resourceGroups/TestRG/providers/Microsoft.AnalysisServices/servers/azsdktest`;

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /providers/Microsoft.AnalysisServices/operations");
    expect(keys).toContain(`PUT ${SERVER_TEMPLATE}`);
    expect(keys).toContain(`GET ${SERVER_TEMPLATE}`);
    expect(keys).toContain(`POST ${SERVER_TEMPLATE}/suspend`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with the api-version", async () => {
    const payload = { value: [{ name: "Microsoft.AnalysisServices/servers/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.AnalysisServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-beta");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serversGetDetails fills path params and sends the bearer token", async () => {
    const server = { name: "azsdktest", location: "West US", sku: { name: "S1" } };
    const { fetch, calls } = mockFetch(() => json(server));
    const client = createClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const result = await client.serversGetDetails("TestRG", "azsdktest");
    expect(result).toEqual(server);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SERVER_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("serversCreate serialises the body as JSON on PUT", async () => {
    const body = { location: "West US", sku: { name: "S1", tier: "Standard" as const, capacity: 1 } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "azsdktest" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.serversCreate("TestRG", "azsdktest", body);
    expect(created.name).toBe("azsdktest");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVER_PATH);
  });

  test("serversUpdate uses PATCH and per-call subscription override", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "azsdktest" }));
    const client = new OrchidClient({ fetch, subscriptionId: "wrong-sub" });
    await client.serversUpdate("TestRG", "azsdktest", { tags: { env: "test" } }, { subscriptionId: SUB });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVER_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("serversDelete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.serversDelete("TestRG", "azsdktest")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkNameAvailability posts the body to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.serversCheckNameAvailability("WestUS", { name: "azsdktest" });
    expect(result.nameAvailable).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.AnalysisServices/locations/WestUS/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "azsdktest" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serversList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.serversList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.serversList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.serversList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing subscription ids", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.serversList()).rejects.toThrow("Missing subscriptionId");
  });

  test("rejects path parameters containing traversal characters", () => {
    expect(() => OrchidClient.fillPath("/servers/{serverName}", { serverName: "../etc" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => OrchidClient.fillPath("/servers/{serverName}", { serverName: "a/b" })).toThrow(
      "Invalid path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("servers_get_details handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() =>
      json({ name: "azsdktest", location: "West US", sku: { name: "S1" } })
    );
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "servers_get_details");
    if (!tool) {
      throw new Error("servers_get_details tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "TestRG", serverName: "azsdktest" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "azsdktest",
      location: "West US",
      sku: { name: "S1" },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("servers_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("servers_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("server operations resolve and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("servers_resume", {
      resourceGroupName: "TestRG",
      serverName: "azsdktest",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PATH}/resume`);
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
