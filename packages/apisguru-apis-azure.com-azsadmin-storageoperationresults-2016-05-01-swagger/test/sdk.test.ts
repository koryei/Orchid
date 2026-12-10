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

const SUB = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const scope = { subscriptionId: SUB, resourceGroupName: "System.local", location: "local" };
const RESULTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/storageOperationResults";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${RESULTS_PATH}`,
      `GET ${RESULTS_PATH}/{operation}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listStorageOperationResults expands path params and sends api-version", async () => {
    const payload = { value: [{ properties: { provisioningState: "Succeeded" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listStorageOperationResults(scope);
    expect(result).toEqual(payload as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/storageOperationResults`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listStorageOperationResults forwards the OData filter and a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listStorageOperationResults({
      ...scope,
      filter: "properties/provisioningState eq 'Failed'",
      apiVersion: "2016-05-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("properties/provisioningState eq 'Failed'");
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("getStorageOperationResult targets the operation sub-resource", async () => {
    const payload = { properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const operation = "7129ebd4-efb5-4faf-89a5-9b9071811610";
    const result = await client.getStorageOperationResult({ ...scope, operation });
    expect(result).toEqual(payload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/storageOperationResults/${operation}`)).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("encodes path segments so traversal input cannot escape the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getStorageOperationResult({ ...scope, operation: "../../secrets" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).not.toContain("/secrets");
    expect(url.pathname.endsWith("/storageOperationResults/..%2F..%2Fsecrets")).toBe(true);
  });

  test("rejects empty required path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getStorageOperationResult({ ...scope, operation: "" })).rejects.toThrow(
      "Missing required path parameter: operation"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStorageOperationResults(scope)).resolves.toEqual({ value: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStorageOperationResult({ ...scope, operation: "op-1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listStorageOperationResults(scope)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listStorageOperationResults(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listStorageOperationResults(scope)).rejects.toThrow("Invalid CRLF sequence");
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
      client.listStorageOperationResults(scope, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  const empty = (): Response => json({ value: [] });

  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(empty);
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_storage_operation_results");
    if (!tool) {
      throw new Error("list_storage_operation_results tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
  });

  test("get tool handler returns the operation payload", async () => {
    const payload = { properties: { provisioningState: "Succeeded" } };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_storage_operation_result", {
      ...scope,
      operation: "7129ebd4-efb5-4faf-89a5-9b9071811610",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_storage_operation_results", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_storage_operation_results", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(empty).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
