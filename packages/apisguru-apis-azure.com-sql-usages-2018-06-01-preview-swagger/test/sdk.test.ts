import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlUsagesClient,
  createClient,
  type FetchLike,
  type UsageListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "group1";
const INSTANCE_POOL = "testIP";
const USAGES_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/instancePools/${INSTANCE_POOL}/usages`;

const usagesPayload: UsageListResult = {
  value: [
    {
      currentValue: 12,
      id: `${USAGES_PATH}/vcore_utilization`,
      limit: 16,
      name: { localizedValue: "VCore utilization", value: "VCore utilization" },
      requestedLimit: 40,
      type: "Microsoft.Sql/instancePools/usages",
      unit: "VCores",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}/usages",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Usages_ListByInstancePool");
  });
});

describe("SqlUsagesClient", () => {
  test("listByInstancePool targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(usagesPayload));
    const client = new SqlUsagesClient({ fetch, token: "secret-token" });
    const result = await client.listByInstancePool(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE_POOL);
    expect(result).toEqual(usagesPayload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(USAGES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByInstancePool forwards expandChildren only when provided", async () => {
    const plain = mockFetch(() => json({ value: [] }));
    await createClient({ fetch: plain.fetch }).listByInstancePool(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE_POOL);
    const plainUrl = new URL(plain.calls[0]?.url ?? "");
    expect(plainUrl.searchParams.has("expandChildren")).toBe(false);

    const expanded = mockFetch(() => json({ value: [] }));
    await createClient({ fetch: expanded.fetch }).listByInstancePool(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      INSTANCE_POOL,
      { expandChildren: true }
    );
    const expandedUrl = new URL(expanded.calls[0]?.url ?? "");
    expect(expandedUrl.searchParams.get("expandChildren")).toBe("true");
    expect(expandedUrl.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(usagesPayload)
    );
    const client = new SqlUsagesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByInstancePool(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE_POOL)).resolves.toEqual(
      usagesPayload
    );
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlUsagesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listByInstancePool(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE_POOL)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing path params, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SqlUsagesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listByInstancePool(SUBSCRIPTION, "..", INSTANCE_POOL)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.listByInstancePool("", RESOURCE_GROUP, INSTANCE_POOL)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new SqlUsagesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByInstancePool(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE_POOL)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new SqlUsagesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("sends extra headers, honours abort signals and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new SqlUsagesClient({ fetch, headers: { "x-ms-client-request-id": "abc" } });
    await client.listByInstancePool(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE_POOL);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");

    const controller = new AbortController();
    const hanging = mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        })
    );
    const aborting = new SqlUsagesClient({ fetch: hanging.fetch, maxRetries: 0 });
    const pending = aborting.listByInstancePool(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      INSTANCE_POOL,
      {},
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow();

    const crlf = new SqlUsagesClient({ fetch: mockFetch(() => json({})).fetch, token: "bad\r\nheader" });
    await expect(crlf.listByInstancePool(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE_POOL)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("usages_list_by_instance_pool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(usagesPayload));
    const tools = createMcpTools(new SqlUsagesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list_by_instance_pool");
    if (!tool) {
      throw new Error("usages_list_by_instance_pool tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      instancePoolName: INSTANCE_POOL,
      expandChildren: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(usagesPayload));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(USAGES_PATH);
    expect(url.searchParams.get("expandChildren")).toBe("true");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlUsagesClient({ fetch }));
    const invalid = await server.callTool("usages_list_by_instance_pool", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      instancePoolName: INSTANCE_POOL,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list_by_instance_pool", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      instancePoolName: INSTANCE_POOL,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools returns the full catalogue", async () => {
    const server = createMcpServer(new SqlUsagesClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("usages_list_by_instance_pool");
    expect(server.name).toBe("apisguru-apis-azure.com-sql-usages-2018-06-01-preview-swagger");
    expect(server.version).toBe("0.0.1");
  });
});
