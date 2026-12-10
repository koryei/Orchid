import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONTINUOUS_POINT,
  DATABASE_NAME,
  DATABASE_PATH,
  DISCRETE_POINT,
  RESOURCE_GROUP,
  RESTORE_POINT_LIST,
  RESTORE_POINT_NAME,
  RESTORE_POINT_PATH,
  SERVER_NAME,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const DATABASE_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  databaseName: DATABASE_NAME,
} as const;

const RESTORE_POINT_PARAMS = { ...DATABASE_PARAMS, restorePointName: RESTORE_POINT_NAME } as const;

const DATABASE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/restorePoints";
const RESTORE_POINT_TEMPLATE = `${DATABASE_TEMPLATE}/{restorePointName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${DATABASE_TEMPLATE}`,
      `POST ${DATABASE_TEMPLATE}`,
      `DELETE ${RESTORE_POINT_TEMPLATE}`,
      `GET ${RESTORE_POINT_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(4);
  });
});

describe("OrchidClient", () => {
  test("listByDatabase hits the restore points path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(RESTORE_POINT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByDatabase(DATABASE_PARAMS);
    expect(result).toEqual(RESTORE_POINT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DATABASE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("create posts the restore point definition as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(DISCRETE_POINT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.create(DATABASE_PARAMS, { restorePointLabel: "mylabel" });
    expect(created.name).toBe(RESTORE_POINT_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(DATABASE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ restorePointLabel: "mylabel" });
  });

  test("get interpolates the restore point name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTINUOUS_POINT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const point = await client.get(RESTORE_POINT_PARAMS);
    expect(point.properties?.restorePointType).toBe("CONTINUOUS");
    expect(calls[0]?.url.pathname).toBe(RESTORE_POINT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("delete tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.delete(RESTORE_POINT_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(RESTORE_POINT_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CONTINUOUS_POINT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(RESTORE_POINT_PARAMS)).resolves.toEqual(CONTINUOUS_POINT);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 retries are exhausted and does not retry 404", async () => {
    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const retrying = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await retrying.listByDatabase(DATABASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);

    const missing = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: missing.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(RESTORE_POINT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByDatabase(DATABASE_PARAMS)).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/restorePoints")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByDatabase(DATABASE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTINUOUS_POINT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(RESTORE_POINT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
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
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("restore_points_list_by_database handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(RESTORE_POINT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "restore_points_list_by_database");
    if (!tool) {
      throw new Error("restore_points_list_by_database tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RESTORE_POINT_LIST));
  });

  test("restore_points_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("restore_points_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
      restorePointName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("restore_points_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
      restorePointName: RESTORE_POINT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("restore_points_create and restore_points_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(DISCRETE_POINT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
    };
    const created = await server.callTool("restore_points_create", {
      ...base,
      parameters: { restorePointLabel: "mylabel" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(RESTORE_POINT_NAME);
    const deleted = await server.callTool("restore_points_delete", { ...base, restorePointName: RESTORE_POINT_NAME });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([DATABASE_PATH, RESTORE_POINT_PATH]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
