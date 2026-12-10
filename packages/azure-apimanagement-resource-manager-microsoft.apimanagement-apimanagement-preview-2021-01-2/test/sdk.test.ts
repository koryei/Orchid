import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `GET ${ITEM_PATH}`,
      `DELETE ${ITEM_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDeletedServices targets the collection path with api-version", async () => {
    const payload = { value: [{ name: "apim-1", location: "westus" }], nextLink: null };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listDeletedServices(SUBSCRIPTION);
    expect(result.value).toEqual([{ name: "apim-1", location: "westus" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/deletedservices`
    );
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDeletedServices normalises an empty body to an empty collection", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    expect(await client.listDeletedServices(SUBSCRIPTION)).toEqual({ value: [] });
  });

  test("getDeletedService fills path parameters and forwards the bearer token", async () => {
    const contract = { id: "/x", name: "apim-1", serviceId: "s1", location: "westus" };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.getDeletedService(SUBSCRIPTION, "westus", "apim-1");
    expect(result).toEqual(contract);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/locations/westus/deletedservices/apim-1`
    );
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("purgeDeletedService returns status, location and body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "apim-1" }, 202, { Location: "https://management.azure.com/operations/1" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.purgeDeletedService(SUBSCRIPTION, "westus", "apim-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(result.status).toBe(202);
    expect(result.location).toBe("https://management.azure.com/operations/1");
    expect(result.body).toEqual({ name: "apim-1" });
  });

  test("purgeDeletedService tolerates a 204 no-content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.purgeDeletedService(SUBSCRIPTION, "westus", "apim-1");
    expect(result.status).toBe(204);
    expect(result.body).toBeUndefined();
    expect(result.location).toBeNull();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.listDeletedServices(SUBSCRIPTION)).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDeletedServices(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .getDeletedService(SUBSCRIPTION, "westus", "apim-1")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.message).toContain("HTTP 403");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listDeletedServices(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client
      .listDeletedServices(SUBSCRIPTION, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("aborted");
    }
  });

  test("rejects path traversal, bad protocols and empty parameters", async () => {
    const unsafeBase = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => unsafeBase.buildUrl("/deletedservices")).toThrow("Unsupported protocol");

    const safe = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const traversal = await safe
      .getDeletedService(SUBSCRIPTION, "../admin", "apim-1")
      .catch((err: unknown) => err);
    expect(traversal instanceof Error).toBe(true);
    if (traversal instanceof Error) {
      expect(traversal.message).toContain("Invalid path parameter");
    }

    const empty = await safe
      .getDeletedService(SUBSCRIPTION, "westus", "")
      .catch((err: unknown) => err);
    expect(empty instanceof Error).toBe(true);
    if (empty instanceof Error) {
      expect(empty.message).toContain("Empty path parameter");
    }

    const url = safe.buildUrl("/a", { x: 1, y: "2", z: undefined });
    expect(url.searchParams.get("x")).toBe("1");
    expect(url.searchParams.get("y")).toBe("2");
    expect(url.searchParams.has("z")).toBe(false);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    const error = await client.listDeletedServices(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Invalid CRLF sequence");
    }
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${COLLECTION_PATH}`, `GET ${ITEM_PATH}`, `DELETE ${ITEM_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "apim-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "deleted_services_list_by_subscription");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "apim-1" }] }));
  });

  test("get and purge handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("deleted_services_get_by_name", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("deleted_services_get_by_name", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
      serviceName: "apim-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const purge = await server.callTool("deleted_services_purge", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
      serviceName: "apim-1",
    });
    expect(purge.isError).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.name).toContain("azure-apimanagement");
  });
});
