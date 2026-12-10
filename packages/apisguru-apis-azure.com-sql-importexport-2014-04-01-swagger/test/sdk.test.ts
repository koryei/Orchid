import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DATABASE_NAME,
  DATABASE_PATH,
  EXPORT_BODY,
  EXTENSION_NAME,
  IMPORT_BODY,
  IMPORT_EXPORT_RESPONSE,
  IMPORT_EXTENSION_BODY,
  RESOURCE_GROUP,
  SERVER_NAME,
  SERVER_PATH,
  SUB_ID,
} from "./fixtures";

const DATABASE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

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

const DATABASE_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  databaseName: DATABASE_NAME,
} as const;

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)).toEqual([
      `POST ${DATABASE_TEMPLATE}/export Databases_Export`,
      `PUT ${DATABASE_TEMPLATE}/extensions/{extensionName} Databases_CreateImportOperation`,
      `POST ${SERVER_TEMPLATE}/import Databases_Import`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(3);
  });
});

describe("OrchidClient", () => {
  test("exportDatabase posts the bacpac request with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(IMPORT_EXPORT_RESPONSE));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.exportDatabase(DATABASE_PARAMS, EXPORT_BODY);
    expect(result?.properties?.status).toBe("Completed");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/export`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(EXPORT_BODY);
  });

  test("createImportOperation puts the extension body into the database path", async () => {
    const { fetch, calls } = mockFetch(() => json(IMPORT_EXPORT_RESPONSE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.createImportOperation(
      { ...DATABASE_PARAMS, extensionName: EXTENSION_NAME },
      IMPORT_EXTENSION_BODY
    );
    expect(result?.name).toBe(IMPORT_EXPORT_RESPONSE.name);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/extensions/${EXTENSION_NAME}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(IMPORT_EXTENSION_BODY);
  });

  test("importDatabase posts to the server import path and tolerates 202 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.importDatabase(SERVER_PARAMS, IMPORT_BODY);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/import`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(IMPORT_EXPORT_RESPONSE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.exportDatabase(DATABASE_PARAMS, EXPORT_BODY, { apiVersion: "2020-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(IMPORT_EXPORT_RESPONSE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.exportDatabase(DATABASE_PARAMS, EXPORT_BODY);
    expect(result?.properties?.requestType).toBe("Export");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.importDatabase(SERVER_PARAMS, IMPORT_BODY).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.exportDatabase(DATABASE_PARAMS, EXPORT_BODY)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.importDatabase(SERVER_PARAMS, IMPORT_BODY)).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(IMPORT_EXPORT_RESPONSE));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "value\r\nInjected: yes" },
      maxRetries: 0,
    });
    await expect(client.exportDatabase(DATABASE_PARAMS, EXPORT_BODY)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.importDatabase(SERVER_PARAMS, IMPORT_BODY, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(IMPORT_EXPORT_RESPONSE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.exportDatabase(DATABASE_PARAMS, EXPORT_BODY);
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
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)
    );
  });

  test("databases_export handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(IMPORT_EXPORT_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "databases_export");
    if (!tool) {
      throw new Error("databases_export tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      ...DATABASE_PARAMS,
      requestBody: EXPORT_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(IMPORT_EXPORT_RESPONSE));
  });

  test("databases_create_import_operation validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("databases_create_import_operation", {
      subscriptionId: SUB_ID,
      ...DATABASE_PARAMS,
      extensionName: "restore",
      requestBody: IMPORT_EXTENSION_BODY,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("databases_create_import_operation", {
      subscriptionId: SUB_ID,
      ...DATABASE_PARAMS,
      extensionName: EXTENSION_NAME,
      requestBody: IMPORT_EXTENSION_BODY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("databases_import dispatches to the server import endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(IMPORT_EXPORT_RESPONSE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("databases_import", {
      subscriptionId: SUB_ID,
      ...SERVER_PARAMS,
      requestBody: IMPORT_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(IMPORT_EXPORT_RESPONSE.name);
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/import`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-sql-importexport-2014-04-01-swagger");
  });
});
