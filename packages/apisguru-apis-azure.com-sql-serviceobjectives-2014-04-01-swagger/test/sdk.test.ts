import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceObjective,
  type ServiceObjectiveListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "group1";
const SERVER_NAME = "sqlcrudtest";
const OBJECTIVE_NAME = "29dd7459-4a7c-4e56-be22-f0adda49440d";
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const OBJECTIVES_TEMPLATE = `${SERVER_TEMPLATE}/serviceObjectives`;
const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;
const OBJECTIVE_PATH = `${SERVER_PATH}/serviceObjectives/${OBJECTIVE_NAME}`;

const OBJECTIVE: ServiceObjective = {
  id: OBJECTIVE_PATH,
  location: "Central US",
  name: OBJECTIVE_NAME,
  type: "Microsoft.Sql/servers/serviceObjectives",
  properties: {
    enabled: false,
    isDefault: false,
    isSystem: true,
    serviceObjectiveName: "System0",
  },
};

const OBJECTIVE_LIST: ServiceObjectiveListResult = { value: [OBJECTIVE] };

interface Recorded {
  url: URL;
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
      url,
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

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([`GET ${OBJECTIVES_TEMPLATE}`, `GET ${OBJECTIVES_TEMPLATE}/{serviceObjectiveName}`]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(2);
  });
});

describe("OrchidClient", () => {
  test("listByServer calls the service objectives collection with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OBJECTIVE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByServer(SERVER_PARAMS);
    expect(result).toEqual(OBJECTIVE_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/serviceObjectives`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates the service objective name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(OBJECTIVE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get({ ...SERVER_PARAMS, serviceObjectiveName: OBJECTIVE_NAME });
    expect(result.properties?.serviceObjectiveName).toBe("System0");
    expect(calls[0]?.url.pathname).toBe(OBJECTIVE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("honours an api-version override per request", async () => {
    const { fetch, calls } = mockFetch(() => json(OBJECTIVE_LIST));
    const client = createClient({ fetch, subscriptionId: SUB_ID, apiVersion: "2014-04-01" });
    await client.listByServer(SERVER_PARAMS, { apiVersion: "2020-02-02-preview" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-02-02-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(OBJECTIVE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.get({ ...SERVER_PARAMS, serviceObjectiveName: OBJECTIVE_NAME });
    expect(result.name).toBe(OBJECTIVE_NAME);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByServer(SERVER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.listByServer(SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByServer(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/serviceObjectives")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByServer(SERVER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(OBJECTIVE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get({ ...SERVER_PARAMS, serviceObjectiveName: OBJECTIVE_NAME });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("service_objectives_list_by_server executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(OBJECTIVE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "service_objectives_list_by_server");
    if (!tool) {
      throw new Error("service_objectives_list_by_server tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OBJECTIVE_LIST));
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/serviceObjectives`);
  });

  test("service_objectives_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("service_objectives_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      serviceObjectiveName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_objectives_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      serviceObjectiveName: OBJECTIVE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("service_objectives_get returns the objective payload on success", async () => {
    const { fetch, calls } = mockFetch(() => json(OBJECTIVE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("service_objectives_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      serviceObjectiveName: OBJECTIVE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(OBJECTIVE_NAME);
    expect(calls[0]?.url.pathname).toBe(OBJECTIVE_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
