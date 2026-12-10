import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoggerContract,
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

const BASE_URL = "https://apimService1.management.azure-api.net";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /loggers",
      "DELETE /loggers/{loggerid}",
      "GET /loggers/{loggerid}",
      "PATCH /loggers/{loggerid}",
      "PUT /loggers/{loggerid}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("loggersList decodes the collection and forwards OData paging", async () => {
    const payload = { count: 1, nextLink: "", value: [{ id: "loggerId" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const result = await client.loggersList({ filter: "id eq 'a'", top: 10, skip: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/loggers");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(url.searchParams.get("$filter")).toBe("id eq 'a'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loggerGet encodes path parameters and sends the API key", async () => {
    const payload: LoggerContract = {
      id: "loggerId",
      properties: { credentials: { name: "hydraeventhub" }, loggerType: "azureEventHub" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: BASE_URL, apiKey: "key-value" });
    const result = await client.loggerGet({ loggerid: "logger id" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/loggers/logger%20id");
    expect(calls[0]?.headers.get("Authorization")).toBe("key-value");
  });

  test("loggerCreateOrUpdate sends the JSON body and optional If-Match header", async () => {
    const body = {
      properties: {
        loggerType: "azureEventHub" as const,
        credentials: { name: "hydraeventhub" },
        isBuffered: false,
      },
    };
    const { fetch, calls } = mockFetch(() => json({ id: "loggerId", ...body }, 201));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    await client.loggerCreateOrUpdate({ loggerid: "loggerId", body, ifMatch: "*" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("loggerUpdate and loggerDelete require If-Match and tolerate empty responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    await client.loggerUpdate({
      loggerid: "loggerId",
      ifMatch: "etag-value",
      body: { properties: { description: "updated" } },
    });
    await client.loggerDelete({ loggerid: "loggerId", ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-value");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { description: "updated" } }));
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loggersList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loggersList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 3 });
    await expect(client.loggersList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.loggersList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/loggers")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => httpClient.expandPath("/loggers/{loggerid}", { loggerid: "" })).toThrow(
      "Missing path parameter: loggerid"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.loggersList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("logger_list handler executes the SDK call", async () => {
    const payload = { value: [{ id: "loggerId" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tool = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE_URL })).find(
      (entry) => entry.name === "logger_list"
    );
    if (!tool) {
      throw new Error("logger_list tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("logger_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const invalid = await server.callTool("logger_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("logger_get", { loggerid: "loggerId" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("logger_create_or_update handler returns the created entity", async () => {
    const payload: LoggerContract = {
      id: "loggerId",
      properties: { credentials: { name: "hydraeventhub" }, loggerType: "azureEventHub" },
    };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const result = await server.callTool("logger_create_or_update", {
      loggerid: "loggerId",
      body: {
        properties: { credentials: { name: "hydraeventhub" }, loggerType: "azureEventHub" },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("PUT");
  });

  test("mutating handlers return acknowledgements", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const deleted = await server.callTool("logger_delete", { loggerid: "loggerId", ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("logger_update", {
      loggerid: "loggerId",
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(updated.content[0]?.text).toBe("updated");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
