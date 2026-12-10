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

const SUB = "c3aa9078-0000-0000-0000-e36f151182d7";
const RG = "default-sql-onebox";
const SERVER = "testsvr11";
const DB = "db1";
const CURRENT_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DB}/automaticTuning/current`;

const tuningPayload = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DB}/automaticTuning/current`,
  name: "current",
  type: "Microsoft.Sql/servers/databases/automaticTuning",
  properties: {
    actualState: "Auto",
    desiredState: "Auto",
    options: {
      createIndex: { actualState: "On", desiredState: "Default", reasonCode: 2, reasonDesc: "AutoConfigured" },
      dropIndex: { actualState: "Off", desiredState: "Default", reasonCode: 2, reasonDesc: "AutoConfigured" },
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers both OpenAPI operations of the spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`GET ${CURRENT_PATH.replace(SUB, "{subscriptionId}").replace(RG, "{resourceGroupName}").replace(SERVER, "{serverName}").replace(DB, "{databaseName}")}`);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()).toEqual([
      "DatabaseAutomaticTuning_Get",
      "DatabaseAutomaticTuning_Update",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path).toBe(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/automaticTuning/current"
      );
    }
  });
});

describe("OrchidClient", () => {
  test("getAutomaticTuning sends api-version and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(tuningPayload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.getAutomaticTuning({
      resourceGroupName: RG,
      serverName: SERVER,
      databaseName: DB,
    });
    expect(result).toEqual(tuningPayload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CURRENT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateAutomaticTuning PATCHes the JSON body", async () => {
    const body = {
      properties: {
        desiredState: "Custom" as const,
        options: { createIndex: { desiredState: "Off" as const } },
      },
    };
    const { fetch, calls } = mockFetch(() => json({ ...tuningPayload, ...body }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.updateAutomaticTuning(
      { resourceGroupName: RG, serverName: SERVER, databaseName: DB },
      body
    );
    expect(result.properties?.desiredState).toBe("Custom");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CURRENT_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("accepts an explicit subscriptionId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(tuningPayload));
    const client = new OrchidClient({ fetch });
    await client.getAutomaticTuning({
      subscriptionId: "sub-override",
      resourceGroupName: RG,
      serverName: SERVER,
      databaseName: DB,
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/sub-override/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DB}/automaticTuning/current`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(tuningPayload)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAutomaticTuning({ resourceGroupName: RG, serverName: SERVER, databaseName: DB });
    expect(result.name).toBe("current");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceTemporarilyUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getAutomaticTuning({ resourceGroupName: RG, serverName: SERVER, databaseName: DB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceTemporarilyUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "InvalidIdentifier" } }, 400));
    const client = new OrchidClient({ fetch: unauthorized.fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(
      client.updateAutomaticTuning({ resourceGroupName: RG, serverName: SERVER, databaseName: DB }, {})
    ).rejects.toThrow("HTTP 400");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      broken.getAutomaticTuning({ resourceGroupName: RG, serverName: SERVER, databaseName: DB })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path params and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/x/automaticTuning/current")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getAutomaticTuning({ resourceGroupName: RG, serverName: SERVER, databaseName: DB })).toThrow(
      "subscriptionId"
    );
    expect(() =>
      client.getAutomaticTuning({
        subscriptionId: SUB,
        resourceGroupName: "../../etc",
        serverName: SERVER,
        databaseName: DB,
      })
    ).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(tuningPayload));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "database_automatic_tuning_get");
    if (!tool) {
      throw new Error("database_automatic_tuning_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, serverName: SERVER, databaseName: DB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(tuningPayload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CURRENT_PATH);
  });

  test("update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "InvalidAutomaticTuningUpsertRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("database_automatic_tuning_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("database_automatic_tuning_update", {
      resourceGroupName: RG,
      serverName: SERVER,
      databaseName: DB,
      body: { properties: { desiredState: "Auto" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("rejects unknown advisor option keys and unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(tuningPayload)).fetch }));
    const badOption = await server.callTool("database_automatic_tuning_update", {
      resourceGroupName: RG,
      serverName: SERVER,
      databaseName: DB,
      body: { properties: { options: { createIndex: { desiredState: "Maybe" } } } },
    });
    expect(badOption.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
