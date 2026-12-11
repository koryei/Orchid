import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, createClient, OrchidClient, pathParamNames, SDK_ENDPOINTS } from "../src/client";
import { createMcpServer, MCP_TOOLS, schemaForPath } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  contentType: string | null;
  body: string;
}

interface Mock {
  url: string;
  hits: Recorded[];
  stop: () => void;
}

const running: Mock[] = [];

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

function startMock(
  reply: (hit: Recorded) => { status: number; body?: unknown; headers?: Record<string, string> }
): Mock {
  const hits: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const hit: Recorded = {
        method: request.method,
        path: url.pathname,
        search: url.search,
        contentType: request.headers.get("content-type"),
        body: await request.text(),
      };
      hits.push(hit);
      const result = reply(hit);
      return new Response(result.body === undefined ? "" : JSON.stringify(result.body), {
        status: result.status,
        headers: { "content-type": "application/json", ...(result.headers ?? {}) },
      });
    },
  });
  const mock: Mock = {
    url: `http://127.0.0.1:${server.port}`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-test";
const VAULT = "vault-test";

describe("SDK endpoint table", () => {
  test("covers every operation exactly once with unique operationIds", () => {
    expect(SDK_ENDPOINTS.length).toBe(102);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const operations = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === "Operations_List");
    expect(operations?.method).toBe("GET");
    expect(operations?.path).toBe(
      "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/operations"
    );
  });

  test("extracts unique path parameter names from a template", () => {
    expect(pathParamNames("/a/{x}/b/{y}/c/{x}")).toEqual(["x", "y"]);
    expect(pathParamNames("/plain")).toEqual([]);
  });
});

describe("SDK client", () => {
  test("GET operations list hits the ARM path with api-version", async () => {
    const mock = startMock(() => ({ status: 200, body: { value: [{ name: "Microsoft.RecoveryServices/vaults/read" }] } }));
    const client = createClient({ baseUrl: mock.url });
    const result = await client.call<{ value: Array<{ name: string }> }>("Operations_List", {
      path: { subscriptionId: SUB, resourceGroupName: RG },
    });
    expect(result.value[0]?.name).toBe("Microsoft.RecoveryServices/vaults/read");
    expect(mock.hits.length).toBe(1);
    expect(mock.hits[0]?.method).toBe("GET");
    expect(mock.hits[0]?.path).toBe(
      `/Subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.RecoveryServices/operations`
    );
    expect(mock.hits[0]?.search).toContain("api-version=2016-08-10");
  });

  test("POST sends a JSON body and content-type header", async () => {
    const mock = startMock(() => ({ status: 200, body: { name: "cloud1" } }));
    const client = createClient({ baseUrl: mock.url });
    const result = await client.call<{ name: string }>("ReplicationFabrics_CheckConsistency", {
      path: { subscriptionId: SUB, resourceGroupName: RG, resourceName: VAULT, fabricName: "cloud1" },
      body: { properties: {} },
    });
    expect(result.name).toBe("cloud1");
    expect(mock.hits[0]?.method).toBe("POST");
    expect(mock.hits[0]?.contentType).toContain("application/json");
    expect(JSON.parse(mock.hits[0]?.body ?? "{}")).toEqual({ properties: {} });
    expect(mock.hits[0]?.path).toContain("/replicationFabrics/cloud1/checkConsistency");
  });

  test("retries a 503 response and then succeeds", async () => {
    let calls = 0;
    const mock = startMock(() => {
      calls += 1;
      return calls === 1 ? { status: 503 } : { status: 200, body: { ok: true } };
    });
    const client = createClient({ baseUrl: mock.url, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("ReplicationFabrics_List", {
      path: { subscriptionId: SUB, resourceGroupName: RG, resourceName: VAULT },
    });
    expect(result.ok).toBe(true);
    expect(mock.hits.length).toBe(2);
  });

  test("throws ApiError for a non-retryable status", async () => {
    const mock = startMock(() => ({ status: 404, body: { message: "missing" } }));
    const client = createClient({ baseUrl: mock.url, maxRetries: 0 });
    let captured: unknown = null;
    try {
      await client.call("ReplicationFabrics_Get", {
        path: { subscriptionId: SUB, resourceGroupName: RG, resourceName: VAULT, fabricName: "cloud1" },
      });
    } catch (error) {
      captured = error;
    }
    expect(captured instanceof ApiError).toBe(true);
    expect((captured as ApiError).status).toBe(404);
  });

  test("rejects traversal path values and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.buildUrl("/Subscriptions/{subscriptionId}/x", { subscriptionId: "../secrets" })
    ).toThrow();
    expect(() => client.buildUrl("/Subscriptions/{subscriptionId}/x", {})).toThrow();
  });

  test("refuses CRLF header injection before sending", async () => {
    const mock = startMock(() => ({ status: 200, body: { ok: true } }));
    const client = createClient({ baseUrl: mock.url, headers: { "x-bad": "a\r\nHost: evil" } });
    let captured: unknown = null;
    try {
      await client.call("ReplicationFabrics_List", {
        path: { subscriptionId: SUB, resourceGroupName: RG, resourceName: VAULT },
      });
    } catch (error) {
      captured = error;
    }
    expect(captured instanceof Error).toBe(true);
    expect(mock.hits.length).toBe(0);
  });

  test("encodes path values and always appends api-version", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/Subscriptions/{subscriptionId}/y", { subscriptionId: "a b" }, { filter: "x" });
    expect(url.pathname).toContain("/Subscriptions/a%20b/y");
    expect(url.searchParams.get("api-version")).toBe("2016-08-10");
    expect(url.searchParams.get("filter")).toBe("x");
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(102);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/Subscriptions/")).toBe(true);
    }
  });

  test("schema rejects a missing path parameter", () => {
    const schema = schemaForPath("/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/x");
    const bad = schema.safeParse({ path: { subscriptionId: SUB } });
    expect(bad.success).toBe(false);
    const good = schema.safeParse({ path: { subscriptionId: SUB, resourceGroupName: RG } });
    expect(good.success).toBe(true);
  });

  test("tool handler performs the HTTP call through the SDK", async () => {
    const mock = startMock(() => ({ status: 200, body: { name: "cloud1", health: "Normal" } }));
    const server = createMcpServer({ baseUrl: mock.url });
    const result = await server.callTool("ReplicationFabrics_Get", {
      path: { subscriptionId: SUB, resourceGroupName: RG, resourceName: VAULT, fabricName: "cloud1" },
    });
    expect((result as { name: string }).name).toBe("cloud1");
    expect(mock.hits[0]?.method).toBe("GET");
    expect(mock.hits[0]?.path).toContain(`/vaults/${VAULT}/replicationFabrics/cloud1`);
  });

  test("tool handler rejects malformed arguments", async () => {
    const server = createMcpServer({ baseUrl: "https://management.azure.com" });
    let captured: unknown = null;
    try {
      await server.callTool("RecoveryPoints_Get", { path: {} });
    } catch (error) {
      captured = error;
    }
    expect(captured instanceof Error).toBe(true);
  });
});
