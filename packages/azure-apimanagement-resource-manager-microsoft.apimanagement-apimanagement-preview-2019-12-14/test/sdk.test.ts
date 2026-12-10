import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BackendContract,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const service = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};
const backendParams = { ...service, backendId: "my-backend" };
const basePath =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid";
const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const expectedEndpoints = [
  `GET ${serviceTemplate}/backends`,
  `HEAD ${serviceTemplate}/backends/{backendId}`,
  `GET ${serviceTemplate}/backends/{backendId}`,
  `PUT ${serviceTemplate}/backends/{backendId}`,
  `PATCH ${serviceTemplate}/backends/{backendId}`,
  `DELETE ${serviceTemplate}/backends/{backendId}`,
  `POST ${serviceTemplate}/backends/{backendId}/reconnect`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(expectedEndpoints);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backendListByService sends OData paging params and the api-version", async () => {
    const page = { value: [{ name: "my-backend" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    const result = await client.backendListByService({ ...service, filter: "name eq 'x'", top: 5, skip: 10 });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${basePath}/backends`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backendGetEntityTag returns the ETag header from a HEAD response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } })
    );
    const client = new OrchidClient({ fetch });
    const state = await client.backendGetEntityTag(backendParams);
    expect(state).toEqual({ etag: "W/\"etag-1\"", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/backends/my-backend`);
  });

  test("backendGet decodes the backend contract", async () => {
    const contract: BackendContract = {
      id: "b1",
      name: "my-backend",
      properties: { protocol: "http", url: "https://api" },
    };
    const { fetch } = mockFetch(() => json(contract));
    const client = createClient({ fetch });
    await expect(client.backendGet(backendParams)).resolves.toEqual(contract);
  });

  test("backendCreateOrUpdate sends the body and If-Match header", async () => {
    const contract: BackendContract = {
      name: "my-backend",
      properties: { protocol: "soap", url: "https://api" },
    };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    const created = await client.backendCreateOrUpdate({
      ...backendParams,
      ifMatch: "*",
      body: contract,
    });
    expect(created).toEqual(contract);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(contract);
  });

  test("backendUpdate and backendDelete forward If-Match and tolerate empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.backendUpdate({ ...backendParams, ifMatch: "etag", body: { properties: { title: "t" } } });
    await client.backendDelete({ ...backendParams, ifMatch: "etag" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag");
  });

  test("backendReconnect posts to the reconnect path with the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.backendReconnect({ ...backendParams, body: { properties: { after: "PT2M" } } });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/backends/my-backend/reconnect`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { after: "PT2M" } });
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backendListByService(service)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backendGet(backendParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backendGet(backendParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("sends a bearer token resolved from an async provider", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: async () => "token-123" });
    await client.backendListByService(service);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backendGet(backendParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.backendGet(backendParams, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x", {})).not.toThrow();
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/backends")
    ).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.backendListByService(service)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(expectedEndpoints);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_list_by_service handler executes the SDK call", async () => {
    const page = { value: [{ name: "my-backend" }] };
    const { fetch } = mockFetch(() => json(page));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_list_by_service");
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler(service);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(page));
  });

  test("backend_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_get", { ...backendParams, backendId: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("backend_get", backendParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutating handlers report success envelopes", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("backend_update", {
      ...backendParams,
      ifMatch: "*",
      body: { properties: { title: "renamed" } },
    });
    const deleted = await server.callTool("backend_delete", { ...backendParams, ifMatch: "*" });
    const reconnected = await server.callTool("backend_reconnect", backendParams);
    expect(updated.content[0]?.text).toBe(JSON.stringify({ updated: true }));
    expect(deleted.content[0]?.text).toBe(JSON.stringify({ deleted: true }));
    expect(reconnected.content[0]?.text).toBe(JSON.stringify({ reconnected: true }));
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE", "POST"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
