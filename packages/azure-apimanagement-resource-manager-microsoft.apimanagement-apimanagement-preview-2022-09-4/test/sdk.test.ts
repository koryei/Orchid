import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LIST_PATH}`,
      `GET ${ITEM_PATH}`,
      `DELETE ${ITEM_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("expandPath encodes path parameters and rejects missing ones", () => {
    expect(expandPath(ITEM_PATH, { subscriptionId: "sub 1", location: "west/us", serviceName: "api-1" })).toBe(
      "/subscriptions/sub%201/providers/Microsoft.ApiManagement/locations/west%2Fus/deletedservices/api-1"
    );
    expect(() => expandPath(ITEM_PATH, { subscriptionId: "sub 1" })).toThrow("Missing path parameter: location");
  });
});

describe("OrchidClient", () => {
  test("listDeletedServices hits the subscription path with api-version and bearer token", async () => {
    const body = { value: [{ name: "svc-1", location: "westus" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listDeletedServices({ subscriptionId: "sub-1" });
    expect(result).toEqual(body);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ApiManagement/deletedservices");
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDeletedServiceByName interpolates location and service name", async () => {
    const contract = { name: "svc-1", location: "westus", serviceId: "srv-1" };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getDeletedServiceByName({
      subscriptionId: "sub-2",
      location: "eastus",
      serviceName: "api-mgmt",
      apiVersion: "2022-09-01-preview",
    });
    expect(result).toEqual(contract);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-2/providers/Microsoft.ApiManagement/locations/eastus/deletedservices/api-mgmt"
    );
  });

  test("purgeDeletedService issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.purgeDeletedService({
      subscriptionId: "sub-3",
      location: "westus",
      serviceName: "svc-3",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-3/providers/Microsoft.ApiManagement/locations/westus/deletedservices/svc-3"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDeletedServices({ subscriptionId: "sub-1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDeletedServiceByName({
      subscriptionId: "sub-1",
      location: "westus",
      serviceName: "svc-1",
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listDeletedServices({ subscriptionId: "sub-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDeletedServices({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-test": "ok\r\ninjected: 1" } });
    await expect(client.listDeletedServices({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.listDeletedServices({ subscriptionId: "sub-1", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(LIST_PATH)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${LIST_PATH}`, `GET ${ITEM_PATH}`, `DELETE ${ITEM_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_deleted_services handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "svc-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_deleted_services");
    if (!tool) {
      throw new Error("list_deleted_services tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"svc-1"}]}');
  });

  test("purge_deleted_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("purge_deleted_service", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("purge_deleted_service", {
      subscriptionId: "sub-1",
      location: "westus",
      serviceName: "svc-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
