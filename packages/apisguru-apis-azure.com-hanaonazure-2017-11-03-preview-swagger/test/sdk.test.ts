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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const HANA = "myHanaInstance";
const MONITOR = "mySapMonitor";

const hanaInstance = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.HanaOnAzure/hanaInstances/${HANA}`,
  location: "westus",
  name: HANA,
  properties: { powerState: "started", provisioningState: "Succeeded" },
  type: "Microsoft.HanaOnAzure/hanaInstances",
};

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain(`PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}`);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/restart");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "HanaOp1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("HanaOp1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.HanaOnAzure/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-03-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("hanaInstancesListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [hanaInstance] }));
    const client = createClient({ fetch });
    const result = await client.hanaInstancesListByResourceGroup(SUB, "group with space");
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/group%20with%20space/providers/Microsoft.HanaOnAzure/hanaInstances`
    );
  });

  test("hanaInstancesUpdate sends a PATCH body with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json(hanaInstance));
    const client = new OrchidClient({ fetch });
    await client.hanaInstancesUpdate(SUB, RG, HANA, { tags: { testkey: "testvalue" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { testkey: "testvalue" } });
  });

  test("hanaInstancesCreate sends a PUT and returns the created instance", async () => {
    const { fetch, calls } = mockFetch(() => json(hanaInstance, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.hanaInstancesCreate(SUB, RG, HANA, { location: "westus" });
    expect(created.name).toBe(HANA);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("restart surfaces the long-running operation poll URL", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response("", {
        status: 202,
        headers: { "Azure-AsyncOperation": "https://management.azure.com/operations/abc" },
      })
    );
    const client = new OrchidClient({ fetch });
    const status = await client.hanaInstancesRestart(SUB, RG, HANA);
    expect(status.status).toBe(202);
    expect(status.pollUrl).toBe("https://management.azure.com/operations/abc");
    expect(calls[0]?.url.endsWith(`/hanaInstances/${HANA}/restart?api-version=2017-11-03-preview`)).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("sapMonitorsGet and sapMonitorsDelete target the SAP monitor path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: MONITOR }) : new Response("", { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const monitor = await client.sapMonitorsGet(SUB, RG, MONITOR);
    expect(monitor.name).toBe(MONITOR);
    const deleted = await client.sapMonitorsDelete(SUB, RG, MONITOR);
    expect(deleted.status).toBe(204);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.hanaInstancesList(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sapMonitorsList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.hanaInstancesGet(SUB, RG, HANA)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.hanaInstancesStart(SUB, RG, HANA, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols, missing path params and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.HanaOnAzure/operations")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.HanaOnAzure/hanaInstances")).toThrow(
      "Missing path parameter: subscriptionId"
    );
    const tainted = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    return expect(
      tainted.operationsList({}).catch((error: unknown) => (error instanceof Error ? error.message : ""))
    ).resolves.toBe("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("hana_instances_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(hanaInstance));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hana_instances_get");
    if (!tool) {
      throw new Error("hana_instances_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, hanaInstanceName: HANA });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(HANA);
    expect(calls[0]?.method).toBe("GET");
  });

  test("hana_instances_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("hana_instances_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      hanaInstanceName: HANA,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("hana_instances_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      hanaInstanceName: HANA,
      body: { tags: { a: "b" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("sap_monitors_create forwards the strict body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: MONITOR }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sap_monitors_create", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      sapMonitorName: MONITOR,
      body: { location: "westus", properties: { hanaDbSqlPort: 1234 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toContain(`/sapMonitors/${MONITOR}?api-version=2017-11-03-preview`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
