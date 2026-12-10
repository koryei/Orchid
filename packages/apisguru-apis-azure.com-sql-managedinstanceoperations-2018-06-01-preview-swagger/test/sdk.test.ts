import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedInstanceOperationListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

const OPERATIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/operations";

const OPERATIONS_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/sqlcrudtest-7398/providers/Microsoft.Sql/managedInstances/sqlcrudtest-4645/operations";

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

const scope = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "sqlcrudtest-7398",
  managedInstanceName: "sqlcrudtest-4645",
};

const sampleList: ManagedInstanceOperationListResult = {
  value: [
    {
      id: `${OPERATIONS_PATH}/11111111-1111-1111-1111-111111111111`,
      name: "11111111-1111-1111-1111-111111111111",
      type: "Microsoft.Sql/managedInstances/operations",
      properties: {
        managedInstanceName: "sqlcrudtest-4645",
        operation: "UpsertManagedServer",
        operationFriendlyName: "MANAGED SERVER UPDATE",
        percentComplete: 100,
        startTime: "2019-09-23T08:05:28.687Z",
        state: "Succeeded",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${OPERATIONS_TEMPLATE}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByManagedInstance hits the operations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listByManagedInstance(scope);
    expect(result).toEqual(sampleList);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listByManagedInstance honours a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.listByManagedInstance({ ...scope, apiVersion: "2021-11-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-11-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleList)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByManagedInstance(scope)).resolves.toEqual(sampleList);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByManagedInstance(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listByManagedInstance(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByManagedInstance(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByManagedInstance({ ...scope, managedInstanceName: "../../etc/passwd" })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByManagedInstance(scope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("listAllByManagedInstance follows nextLink pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "a" }], nextLink: `https://management.azure.com${OPERATIONS_PATH}?page=2` })
        : json({ value: [{ name: "b" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllByManagedInstance(scope);
    expect(all.map((item) => item.name)).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${OPERATIONS_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(scope).success).toBe(true);
    }
  });

  test("handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("managed instance operations tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleList);
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_instance_operations_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_instance_operations_list", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
