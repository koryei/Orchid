import { describe, expect, test } from "bun:test";
import {
  API_PATHS,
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

const SUB = "caac1590-e859-444f-a9e0-62091c0f5929";
const RG = "myResourceGroup";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DeploymentManager`;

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

function empty(status = 200): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain(`POST ${API_PATHS.rollouts}/cancel`);
    expect(keys).toContain(`POST ${API_PATHS.rollouts}/restart`);
    expect(keys).toContain(`PUT ${API_PATHS.serviceUnits}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DeploymentManager/operations"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsGet hits the operations path with api-version", async () => {
    const payload = [{ name: "Microsoft.DeploymentManager/serviceTopologies/read" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.operationsGet({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.DeploymentManager/operations`);
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serviceTopologiesCreateOrUpdate sends the JSON body to the right path", async () => {
    const created = { name: "myTopology", location: "centralus" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.serviceTopologiesCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, serviceTopologyName: "myTopology" },
      { location: "centralus", properties: {} }
    );
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/serviceTopologies/myTopology`);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "centralus", properties: {} });
  });

  test("rolloutsGet forwards retryAttempt and rolloutsRestart forwards skipSucceeded", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Running" }));
    const client = new OrchidClient({ fetch });
    await client.rolloutsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      rolloutName: "myRollout",
      retryAttempt: 2,
    });
    await client.rolloutsRestart({
      subscriptionId: SUB,
      resourceGroupName: RG,
      rolloutName: "myRollout",
      skipSucceeded: true,
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`${BASE}/rollouts/myRollout`);
    expect(first.searchParams.get("retryAttempt")).toBe("2");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`${BASE}/rollouts/myRollout/restart`);
    expect(second.searchParams.get("skipSucceeded")).toBe("true");
    expect(calls[1]?.method).toBe("POST");
  });

  test("delete operations resolve to undefined on 204 and 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? empty(200) : empty(204)));
    const client = new OrchidClient({ fetch });
    await expect(
      client.serviceUnitsDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceTopologyName: "t",
        serviceName: "s",
        serviceUnitName: "u",
      })
    ).resolves.toBeUndefined();
    await expect(
      client.stepsDelete({ subscriptionId: SUB, resourceGroupName: RG, stepName: "deploymentStep1" })
    ).resolves.toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/steps/deploymentStep1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsGet({ subscriptionId: SUB })).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with the CloudError body when exhausted", async () => {
    const body = { error: { code: "ServiceUnavailable", message: "down" } };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsGet({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.asCloudError()).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsGet({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.stepsGet({ subscriptionId: SUB, resourceGroupName: RG, stepName: "s" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "deploymentStep1" }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.stepsGet({ subscriptionId: SUB, resourceGroupName: RG, stepName: "../../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
    await expect(
      client.stepsGet({ subscriptionId: SUB, resourceGroupName: RG, stepName: "ok" })
    ).resolves.toEqual({ name: "deploymentStep1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/steps/ok`);
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/operations")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/operations")).not.toThrow();
    expect(() =>
      client.artifactSourcesGet({
        subscriptionId: "",
        resourceGroupName: RG,
        artifactSourceName: "a",
      })
    ).toThrow("Empty path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.operationsGet({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("service_topologies_get handler executes the SDK call", async () => {
    const topology = { name: "myTopology", location: "centralus" };
    const { fetch, calls } = mockFetch(() => json(topology));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_topologies_get");
    if (!tool) {
      throw new Error("service_topologies_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceTopologyName: "myTopology",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(topology));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/serviceTopologies/myTopology`);
  });

  test("rollouts_cancel handler posts to the cancel path", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Canceling" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("rollouts_cancel", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      rolloutName: "myRollout",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/rollouts/myRollout/cancel`);
  });

  test("steps_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("steps_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      stepName: "deploymentStep1",
      body: { location: "centralus", properties: { stepType: "" } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("steps_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      stepName: "deploymentStep1",
      body: { location: "centralus", properties: { stepType: "Wait", attributes: { duration: "PT20M" } } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
