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

const SCOPE = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-bots",
  resourceName: "samplebot",
};

const BOT_PATH =
  "/subscriptions/sub-123/resourceGroups/rg-bots/providers/Microsoft.BotService/botServices/samplebot";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(21);
    expect(keys).toContain("GET /providers/Microsoft.BotService/botServices/checkNameAvailability");
    expect(keys).toContain("GET /providers/Microsoft.BotService/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders"
    );
    expect(keys).toContain(
      `PUT ${BOT_PATH.replace("sub-123", "{subscriptionId}").replace("rg-bots", "{resourceGroupName}").replace("samplebot", "{resourceName}")}/channels/{channelName}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.BotService/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("botsGet expands path parameters and sends the bearer token", async () => {
    const bot = { name: "samplebot", location: "global" };
    const { fetch, calls } = mockFetch(() => json(bot));
    const client = createClient({ fetch, token: "token-value", subscriptionId: "sub-123" });
    const result = await client.botsGet({ resourceGroupName: "rg-bots", resourceName: "samplebot" });
    expect(result).toEqual(bot);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BOT_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("botsCreate serialises the body and uses PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "samplebot" }, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      location: "global",
      properties: { displayName: "Bot", endpoint: "https://x", msaAppId: "id" },
    };
    await client.botsCreate({ ...SCOPE }, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("channelsCreate and channelsListWithKeys hit the channel routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { channelName: "EmailChannel" } }));
    const client = new OrchidClient({ fetch });
    const scope = { ...SCOPE, channelName: "EmailChannel" };
    await client.channelsCreate(scope, { properties: { channelName: "EmailChannel" } });
    await client.channelsListWithKeys(scope);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BOT_PATH}/channels/EmailChannel`);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${BOT_PATH}/channels/EmailChannel/listChannelWithKeys`
    );
    expect(calls[1]?.method).toBe("POST");
  });

  test("botsDelete resolves to undefined on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.botsDelete({ ...SCOPE })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.channelsListByResourceGroup({ ...SCOPE }).catch((err: unknown) => err);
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
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and non-http protocols", () => {
    const unsupported = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => unsupported.buildUrl("/operations")).toThrow("Unsupported protocol");
    const plain = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => plain.botsGet({ ...SCOPE, resourceName: "" })).toThrow(
      "Missing path parameter: resourceName"
    );
  });

  test("percent-encodes path parameter values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.botConnectionGet({
      ...SCOPE,
      resourceName: "bot name",
      connectionName: "conn/one",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/botServices/bot%20name/Connections/conn%2Fone");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.BotService/botService/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("bots_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bots_get", { resourceGroupName: "rg-bots" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("bots_get", { ...SCOPE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler is wired to its SDK route", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      seen.push(`${init?.method ?? "GET"} ${url.pathname}`);
      return json({});
    };
    const server = createMcpServer(
      new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-123" })
    );
    const inputs: Record<string, unknown> = {
      operations_list: {},
      bots_list: {},
      bot_connection_list_service_providers: {},
      bots_list_by_resource_group: { resourceGroupName: "rg-bots" },
      bots_get: { ...SCOPE },
      bots_delete: { ...SCOPE },
      bots_update: { ...SCOPE, body: {} },
      bots_create: { ...SCOPE, body: {} },
      bot_connection_list_by_bot_service: { ...SCOPE },
      bot_connection_delete: { ...SCOPE, connectionName: "conn" },
      bot_connection_get: { ...SCOPE, connectionName: "conn" },
      bot_connection_update: { ...SCOPE, connectionName: "conn", body: {} },
      bot_connection_create: { ...SCOPE, connectionName: "conn", body: {} },
      bot_connection_list_with_secrets: { ...SCOPE, connectionName: "conn" },
      channels_list_by_resource_group: { ...SCOPE },
      channels_delete: { ...SCOPE, channelName: "EmailChannel" },
      channels_get: { ...SCOPE, channelName: "EmailChannel" },
      channels_update: { ...SCOPE, channelName: "EmailChannel", body: {} },
      channels_create: { ...SCOPE, channelName: "EmailChannel", body: {} },
      channels_list_with_keys: { ...SCOPE, channelName: "EmailChannel" },
      bots_get_check_name_availability: {
        body: { name: "bot", type: "Microsoft.BotService/botServices" },
      },
    };
    for (const tool of server.tools) {
      expect(Object.keys(inputs)).toContain(tool.name);
      const result = await server.callTool(tool.name, inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(seen).toHaveLength(21);
    expect(seen).toContain("GET /providers/Microsoft.BotService/operations");
    expect(seen).toContain(
      `POST ${BOT_PATH}/channels/EmailChannel/listChannelWithKeys`
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
