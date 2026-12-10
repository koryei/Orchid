import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlServersClient,
  createClient,
  isLongRunningResult,
  type CheckNameAvailabilityResponse,
  type FetchLike,
  type Server,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "sqlcrudtest-7398";
const SERVER_NAME = "sqlcrudtest-4645";
const SERVER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;

const sampleServer: Server = {
  id: SERVER_PATH,
  name: SERVER_NAME,
  type: "Microsoft.Sql/servers",
  location: "japaneast",
  tags: { tagKey1: "TagValue1" },
  properties: {
    administratorLogin: "dummylogin",
    fullyQualifiedDomainName: `${SERVER_NAME}.database.windows.net`,
    state: "Ready",
    version: "12.0",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Sql/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SqlServersClient", () => {
  test("listServers targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleServer], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlServersClient({ fetch, token: "secret-token" });
    const result = await client.listServers(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Sql/servers`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup and getServer build the ARM resource paths", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleServer));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers`
    );
    const server = await client.getServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER_NAME);
    expect(server).toEqual(sampleServer);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(SERVER_PATH);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2019-06-01-preview");
  });

  test("checkNameAvailability posts the request body as JSON", async () => {
    const response: CheckNameAvailabilityResponse = {
      available: false,
      message: "Specified server name is already used",
      name: "server1",
      reason: "AlreadyExists",
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new SqlServersClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, {
      name: "server1",
      type: "Microsoft.Sql/servers",
    });
    expect(result).toEqual(response);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "server1", type: "Microsoft.Sql/servers" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Sql/checkNameAvailability`
    );
  });

  test("createOrUpdateServer returns the server on 201 and the operation headers on 202", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(sampleServer, 201)
        : new Response("", {
            status: 202,
            headers: { Location: `${SERVER_PATH}?api-version=2019-06-01-preview`, "Retry-After": "30" },
          })
    );
    const client = new SqlServersClient({ fetch });
    const created = await client.createOrUpdateServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER_NAME, sampleServer);
    expect(created).toEqual(sampleServer);
    expect(isLongRunningResult(created)).toBe(false);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleServer);

    const accepted = await client.createOrUpdateServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER_NAME, sampleServer);
    expect(isLongRunningResult(accepted)).toBe(true);
    if (isLongRunningResult(accepted)) {
      expect(accepted.status).toBe(202);
      expect(accepted.retryAfter).toBe("30");
      expect(accepted.location?.includes(SERVER_PATH)).toBe(true);
    }
  });

  test("updateServer patches and deleteServer resolves long-running headers", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleServer) : new Response("", { status: 202, headers: { "Retry-After": "5" } })
    );
    const client = createClient({ fetch });
    const updated = await client.updateServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER_NAME, {
      tags: { tagKey1: "TagValue1" },
    });
    expect(updated).toEqual(sampleServer);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tagKey1: "TagValue1" } });

    const deleted = await client.deleteServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER_NAME);
    expect(deleted.status).toBe(202);
    expect(deleted.retryAfter).toBe("5");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SqlServersClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServers(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlServersClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listServers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new SqlServersClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getServer(SUBSCRIPTION, "..", SERVER_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getServer(SUBSCRIPTION, RESOURCE_GROUP, "")).rejects.toThrow(
      "Missing path parameter: serverName"
    );

    const malformed = new SqlServersClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listServers(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    const crlf = new SqlServersClient({ headers: { "X-Trace": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(crlf.listServers(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new SqlServersClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("servers_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleServer] }));
    const tools = createMcpTools(new SqlServersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "servers_list");
    if (!tool) {
      throw new Error("servers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [sampleServer] });
  });

  test("servers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlServersClient({ fetch }));
    const invalid = await server.callTool("servers_get", { subscriptionId: "", resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("servers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("servers_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleServer));
    const server = createMcpServer(new SqlServersClient({ fetch }));
    const result = await server.callTool("servers_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      body: sampleServer,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleServer);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
