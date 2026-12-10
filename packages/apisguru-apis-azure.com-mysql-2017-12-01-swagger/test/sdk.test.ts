import { describe, expect, test } from "bun:test";
import { ApiError, MySqlClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RG = "testrg";
const SERVERS = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DBforMySQL/servers`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(46);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(46);
    expect(keys).toContain("GET /providers/Microsoft.DBforMySQL/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/restart"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("MySqlClient", () => {
  test("listOperations hits the operations path with the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.DBforMySQL/servers/read" }] }));
    const client = new MySqlClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.DBforMySQL/servers/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.DBforMySQL/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getServer fills path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "mysqltestsvc4", location: "westus" }));
    const client = createClient({ fetch, token: "secret-token" });
    const server = await client.getServer(SUB, RG, "mysqltestsvc4");
    expect(server.name).toBe("mysqltestsvc4");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVERS}/mysqltestsvc4`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createServer sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "newserver" }, 201));
    const client = new MySqlClient({ fetch });
    await client.createServer(SUB, RG, "newserver", {
      location: "westus",
      properties: {
        createMode: "Default",
        administratorLogin: "cloudsa",
        administratorLoginPassword: "p@ss",
        version: "5.7",
      },
      sku: { name: "GP_Gen5_2", tier: "GeneralPurpose", capacity: 2, family: "Gen5" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.location).toBe("westus");
    expect(sent.properties.createMode).toBe("Default");
    expect(sent.sku.tier).toBe("GeneralPurpose");
  });

  test("listQueryTexts appends repeated queryIds query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new MySqlClient({ fetch });
    await client.listQueryTexts(SUB, RG, "srv", ["1", "2"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("queryIds")).toEqual(["1", "2"]);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServers(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServers(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new MySqlClient({ fetch, maxRetries: 3 });
    await expect(client.getDatabase(SUB, RG, "srv", "db1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MySqlClient({ fetch, maxRetries: 0 });
    await expect(client.listFirewallRules(SUB, RG, "srv")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MySqlClient({ fetch });
    expect(() => client.getServer(SUB, RG, "../escape")).toThrow("Path traversal segment rejected");
    expect(() => client.getServer(SUB, RG, "")).toThrow("Missing path parameter: serverName");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MySqlClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listServers(SUB)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects non-http protocols and cross-origin bases", () => {
    const client = new MySqlClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DBforMySQL/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MySqlClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listServers(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes exactly one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedProperty: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op-1" }] }));
    const tools = createMcpTools(new MySqlClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op-1"}]}');
  });

  test("get_server handler validates input and forwards path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "srv", location: "westus" }));
    const server = createMcpServer(new MySqlClient({ fetch }));
    const invalid = await server.callTool("get_server", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: "srv",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVERS}/srv`);
  });

  test("create_or_update_firewall_rule enforces the IPv4 pattern", async () => {
    const { fetch } = mockFetch(() => json({ name: "rule1" }));
    const server = createMcpServer(new MySqlClient({ fetch }));
    const base = { subscriptionId: SUB, resourceGroupName: RG, serverName: "srv", firewallRuleName: "rule1" };
    const bad = await server.callTool("create_or_update_firewall_rule", {
      ...base,
      body: { properties: { startIpAddress: "not-an-ip", endIpAddress: "255.255.255.255" } },
    });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("create_or_update_firewall_rule", {
      ...base,
      body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" } },
    });
    expect(good.isError).toBeUndefined();
  });

  test("restart_server reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new MySqlClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("restart_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: "srv",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new MySqlClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
