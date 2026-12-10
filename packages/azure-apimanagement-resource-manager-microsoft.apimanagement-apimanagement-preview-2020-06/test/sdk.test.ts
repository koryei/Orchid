import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DeletedServiceContract,
  type DeletedServicesCollection,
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
const BY_NAME_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LIST_PATH}`,
      `GET ${BY_NAME_PATH}`,
      `DELETE ${BY_NAME_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "DeletedServices_ListBySubscription",
      "DeletedServices_GetByName",
      "DeletedServices_Purge",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listDeletedServices decodes the collection and sends api-version", async () => {
    const body: DeletedServicesCollection = {
      value: [{ name: "apim1", location: "westus" }],
      nextLink: "https://management.azure.com/next",
    };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const result = await client.listDeletedServices();
    expect(result).toEqual(body);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/providers/Microsoft.ApiManagement/deletedservices"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDeletedServices accepts a per-call subscription override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "client-sub" });
    await client.listDeletedServices({ subscriptionId: "call-sub" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/call-sub/providers/Microsoft.ApiManagement/deletedservices"
    );
  });

  test("getDeletedServiceByName interpolates and encodes path parameters", async () => {
    const contract: DeletedServiceContract = {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim1",
      name: "apim1",
      location: "westus",
      properties: { serviceId: "apim1", deletionDate: "2020-06-01T00:00:00Z" },
    };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const result = await client.getDeletedServiceByName({ location: "west us", serviceName: "apim 1" });
    expect(result).toEqual(contract);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/providers/Microsoft.ApiManagement/locations/west%20us/deletedservices/apim%201"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("purgeDeletedService issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const result = await client.purgeDeletedService({ location: "westus", serviceName: "apim1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-123/providers/Microsoft.ApiManagement/locations/westus/deletedservices/apim1"
    );
  });

  test("rejects unsafe path parameters (traversal)", () => {
    const client = new OrchidClient({ subscriptionId: "sub-123" });
    expect(() =>
      client.getDeletedServiceByName({ location: "westus", serviceName: "../../secret" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.listDeletedServices({ subscriptionId: " " })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDeletedServices()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDeletedServiceByName({ location: "westus", serviceName: "apim1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", maxRetries: 3 });
    await expect(client.listDeletedServices()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", maxRetries: 0 });
    await expect(client.listDeletedServices()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-123", maxRetries: 0 });
    await expect(client.listDeletedServices({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl(LIST_PATH)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-123",
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(client.listDeletedServices()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${LIST_PATH}`, `GET ${BY_NAME_PATH}`, `DELETE ${BY_NAME_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_deleted_services handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "apim1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-123" }));
    const tool = tools.find((entry) => entry.name === "list_deleted_services");
    if (!tool) {
      throw new Error("list_deleted_services tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"apim1\"}]}");
  });

  test("get_deleted_service_by_name validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-123" }));
    const invalid = await server.callTool("get_deleted_service_by_name", { location: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_deleted_service_by_name", {
      location: "westus",
      serviceName: "apim1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("purge_deleted_service handler runs DELETE through the server", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-123" }));
    const result = await server.callTool("purge_deleted_service", {
      location: "westus",
      serviceName: "apim1",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(server.listTools()).toHaveLength(3);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
