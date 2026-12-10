import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  RESTORE_POINTS_PATH,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONTINUOUS_RESTORE_POINT,
  DATABASE_NAME,
  DISCRETE_RESTORE_POINT,
  RESOURCE_GROUP,
  RESTORE_POINT_LIST,
  RESTORE_POINTS_URL_PATH,
  SERVER_NAME,
  SUB_ID,
} from "./fixtures";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const DB_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  databaseName: DATABASE_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the restore points spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(RESTORE_POINTS_PATH);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("RestorePoints_ListByDatabase");
  });
});

describe("OrchidClient", () => {
  test("listByDatabase hits the restore points path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(RESTORE_POINT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByDatabase(DB_PARAMS);
    expect(result.value).toHaveLength(2);
    expect(result.value[1]?.properties?.restorePointType).toBe("CONTINUOUS");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(RESTORE_POINTS_URL_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("supports per-call subscription, api-version and $expand overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(RESTORE_POINT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: "ignored-subscription" });
    await client.listByDatabase(
      { ...DB_PARAMS, subscriptionId: SUB_ID },
      { apiVersion: "2014-04-01", expand: "serviceTierAdvisors" }
    );
    expect(calls[0]?.url.pathname).toBe(RESTORE_POINTS_URL_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("serviceTierAdvisors");
  });

  test("returns a single discrete restore point payload unchanged", async () => {
    const { fetch } = mockFetch(() => json({ value: [DISCRETE_RESTORE_POINT] }));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listByDatabase(DB_PARAMS);
    expect(result.value).toEqual([DISCRETE_RESTORE_POINT]);
    expect(result.value[0]?.properties?.restorePointCreationDate).toBe("2017-07-18T03:09:27Z");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(RESTORE_POINT_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByDatabase(DB_PARAMS)).resolves.toEqual(RESTORE_POINT_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByDatabase(DB_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.listByDatabase(DB_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByDatabase(DB_PARAMS)).rejects.toThrow("Malformed JSON response");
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
    await expect(client.listByDatabase(DB_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(RESTORE_POINT_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listByDatabase(DB_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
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
    expect(MCP_TOOLS[0]?.method).toBe("GET");
    expect(MCP_TOOLS[0]?.path).toBe(RESTORE_POINTS_PATH);
    expect(MCP_TOOLS[0]?.operationId).toBe("RestorePoints_ListByDatabase");
  });

  test("restore_points_list_by_database executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(RESTORE_POINT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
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
    expect(calls[0]?.url.pathname).toBe(RESTORE_POINTS_URL_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("restore_points_list_by_database", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: "bad server",
      databaseName: DATABASE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("restore_points_list_by_database", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("passes $expand and apiVersion through to the request query", async () => {
    const { fetch, calls } = mockFetch(() => json(RESTORE_POINT_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("restore_points_list_by_database", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
      $expand: "transparentDataEncryption",
      apiVersion: "2014-04-01",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("transparentDataEncryption");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("restore_points_list_by_database");
  });
});
