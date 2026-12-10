import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OperationsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationStatus,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const LOCATION = "local";
const PROVIDER = "Microsoft.Fabric.Admin";
const COMPUTE_RESULT = "c1d2e3f4-0000-4000-8000-000000000001";
const NETWORK_RESULT = "c1d2e3f4-0000-4000-8000-000000000002";
const FABRIC_ROOT = `/subscriptions/${SUBSCRIPTION}/resourceGroups/System.${LOCATION}/providers/${PROVIDER}/fabricLocations/${LOCATION}`;
const COMPUTE_PATH = `${FABRIC_ROOT}/computeOperationResults/${COMPUTE_RESULT}`;
const NETWORK_PATH = `${FABRIC_ROOT}/networkOperationResults/${NETWORK_RESULT}`;
const COMPUTE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/System.{location}/providers/{provider}/fabricLocations/{location}/computeOperationResults/{computeOperationResult}";
const NETWORK_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/System.{location}/providers/{provider}/fabricLocations/{location}/networkOperationResults/{networkOperationResult}";

const STATUS: OperationStatus = { properties: { provisioningState: "Succeeded" } };

const COMPUTE_REF = {
  subscriptionId: SUBSCRIPTION,
  location: LOCATION,
  provider: PROVIDER,
  computeOperationResult: COMPUTE_RESULT,
};

const NETWORK_REF = {
  subscriptionId: SUBSCRIPTION,
  location: LOCATION,
  provider: PROVIDER,
  networkOperationResult: NETWORK_RESULT,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COMPUTE_TEMPLATE}`,
      `GET ${NETWORK_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OperationsClient", () => {
  test("getComputeOperation targets the admin host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS, 202));
    const client = new OperationsClient({ fetch, token: "secret-token" });
    const result = await client.getComputeOperation(COMPUTE_REF);
    expect(result).toEqual(STATUS);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COMPUTE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getNetworkOperation fills every path parameter and honours a per-call api version", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS, 202));
    const client = createClient({ fetch });
    const result = await client.getNetworkOperation(NETWORK_REF, { apiVersion: "2019-01-01" });
    expect(result).toEqual(STATUS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(NETWORK_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(STATUS, 202)
    );
    const client = new OperationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getComputeOperation(COMPUTE_REF)).resolves.toEqual(STATUS);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new OperationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getNetworkOperation(NETWORK_REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and unsafe base URLs", async () => {
    const traversal = new OperationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getComputeOperation({ ...COMPUTE_REF, computeOperationResult: "../secrets" })
    ).rejects.toThrow("Unsafe path parameter: computeOperationResult");

    const missing = new OperationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getNetworkOperation({ ...NETWORK_REF, subscriptionId: "" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new OperationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getComputeOperation(COMPUTE_REF)).rejects.toThrow("Malformed JSON response");

    expect(() => new OperationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts in-flight requests and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OperationsClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.getComputeOperation(COMPUTE_REF, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");

    const injected = new OperationsClient({
      fetch: mockFetch(() => json(STATUS)).fetch,
      headers: { "X-Trace": "value\r\nX-Evil: 1" },
    });
    await expect(injected.getComputeOperation(COMPUTE_REF)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(2);
  });

  test("compute handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS, 202));
    const tools = createMcpTools(new OperationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "compute_fabric_operations_get");
    if (!tool) {
      throw new Error("compute_fabric_operations_get tool missing");
    }
    const result = await tool.handler(COMPUTE_REF);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(STATUS));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COMPUTE_PATH);
  });

  test("network handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OperationsClient({ fetch }));
    const invalid = await server.callTool("network_fabric_operations_get", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      provider: "",
      networkOperationResult: NETWORK_RESULT,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_fabric_operations_get", NETWORK_REF);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue lists every tool", async () => {
    const server = createMcpServer(new OperationsClient({ fetch: mockFetch(() => json(STATUS)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools.map((tool) => tool.operationId)).toEqual([
      "ComputeFabricOperations_Get",
      "NetworkFabricOperations_Get",
    ]);
  });
});
