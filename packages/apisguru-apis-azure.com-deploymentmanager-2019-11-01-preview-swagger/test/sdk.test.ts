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
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1" };
const topologyScope = { ...scope, serviceTopologyName: "topo-1" };
const serviceScope = { ...topologyScope, serviceName: "svc-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /providers/Microsoft.DeploymentManager/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DeploymentManager/rollouts/{rolloutName}/cancel"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [{ name: "read" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.DeploymentManager/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("artifactSourcesList substitutes path parameters and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "myArtifactSource" }]));
    const client = createClient({ fetch });
    const sources = await client.artifactSourcesList({ ...scope, resourceGroupName: "rg 1" });
    expect(sources).toEqual([{ name: "myArtifactSource" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%201/providers/Microsoft.DeploymentManager/artifactSources"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-11-01-preview");
  });

  test("artifactSourcesCreateOrUpdate sends a JSON body and returns the created resource", async () => {
    const payload = { location: "centralus", properties: { sourceType: "AzureStorage" } };
    const { fetch, calls } = mockFetch(() => json({ ...payload, name: "src" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.artifactSourcesCreateOrUpdate({
      ...scope,
      artifactSourceName: "src",
      body: payload,
    });
    expect(created).toEqual({ ...payload, name: "src" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/artifactSources/src")).toBe(true);
  });

  test("delete resolves to undefined for an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.stepsDelete({ ...scope, stepName: "waitStep" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rolloutsRestart forwards skipSucceeded and retryAttempt is passed on get", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "myRollout" }));
    const client = new OrchidClient({ fetch });
    await client.rolloutsRestart({ ...scope, rolloutName: "r1", skipSucceeded: true });
    await client.rolloutsGet({ ...scope, rolloutName: "r1", retryAttempt: 2 });
    const restartUrl = new URL(calls[0]?.url ?? "");
    expect(restartUrl.pathname.endsWith("/rollouts/r1/restart")).toBe(true);
    expect(restartUrl.searchParams.get("skipSucceeded")).toBe("true");
    const getUrl = new URL(calls[1]?.url ?? "");
    expect(getUrl.pathname.endsWith("/rollouts/r1")).toBe(true);
    expect(getUrl.searchParams.get("retryAttempt")).toBe("2");
  });

  test("serviceUnitsCreateOrUpdate targets the nested service unit path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "unit" }, 201));
    const client = new OrchidClient({ fetch, apiVersion: "custom-v1" });
    await client.serviceUnitsCreateOrUpdate({
      ...serviceScope,
      serviceUnitName: "unit",
      body: { properties: {} },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DeploymentManager/serviceTopologies/topo-1/services/svc-1/serviceUnits/unit"
    );
    expect(url.searchParams.get("api-version")).toBe("custom-v1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ name: "step" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.stepsList(scope)).resolves.toEqual([{ name: "step" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.rolloutsList(scope).catch((err: unknown) => err);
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
    await expect(client.rolloutsCancel({ ...scope, rolloutName: "r1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.stepsGet({ ...scope, stepName: "s1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DeploymentManager/operations")).toThrow(
      "Unsupported protocol"
    );
    const strict = new OrchidClient();
    expect(() => strict.rolloutsGet({ subscriptionId: "", resourceGroupName: "rg", rolloutName: "r" }))
      .toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"read\"}]}");
  });

  test("service_units_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_units_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_units_get", {
      ...serviceScope,
      serviceUnitName: "unit",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
