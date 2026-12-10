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

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "MyResourceGroup";
const PROFILE = "MyProfile";
const EXPERIMENT = "MyExperiment";

const baseParams = { subscriptionId: SUB, resourceGroupName: RG, profileName: PROFILE };
const experimentParams = { ...baseParams, experimentName: EXPERIMENT };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/NetworkExperimentProfiles`
    );
    expect(keys).toContain(`PATCH ${SDK_ENDPOINTS[4]?.path ?? ""}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProfiles hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: PROFILE }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listProfiles({ subscriptionId: SUB });
    expect(result.value?.[0]?.name).toBe(PROFILE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/NetworkExperimentProfiles`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("profile paths are expanded and encoded, and bearer tokens are sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PROFILE }));
    const client = createClient({ fetch, token: "secret-token" });
    await client.getProfile(baseParams);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/NetworkExperimentProfiles/${PROFILE}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateExperiment sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: EXPERIMENT }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateExperiment(experimentParams, {
      location: "WestUs",
      properties: { enabledState: "Enabled", description: "first" },
    });
    expect(created.name).toBe(EXPERIMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "WestUs",
      properties: { enabledState: "Enabled", description: "first" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/Experiments/${EXPERIMENT}`)).toBe(true);
  });

  test("getTimeseries forwards every required query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { timeseriesType: "LatencyP50" } }));
    const client = new OrchidClient({ fetch, apiVersion: "2019-11-01" });
    await client.getTimeseries(experimentParams, {
      startDateTimeUTC: "2019-07-21T17:32:28Z",
      endDateTimeUTC: "2019-09-21T17:32:28Z",
      aggregationInterval: "Hourly",
      timeseriesType: "LatencyP50",
      country: "USA",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/Experiments/${EXPERIMENT}/Timeseries`)).toBe(true);
    expect(url.searchParams.get("startDateTimeUTC")).toBe("2019-07-21T17:32:28Z");
    expect(url.searchParams.get("aggregationInterval")).toBe("Hourly");
    expect(url.searchParams.get("timeseriesType")).toBe("LatencyP50");
    expect(url.searchParams.get("country")).toBe("USA");
    expect(url.searchParams.get("endpoint")).toBeNull();
  });

  test("deleteProfile resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteProfile(baseParams)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProfiles({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExperiments(baseParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPreconfiguredEndpoints(baseParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listProfiles({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).not.toThrow();
    await expect(client.getProfile({ ...baseParams, subscriptionId: "" })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
    const hostile = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(hostile.listProfiles({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects non-http protocols when building URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/profiles")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call through its handler", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: PROFILE }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_experiment_profiles_list");
    if (!tool) {
      throw new Error("network_experiment_profiles_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: PROFILE }] }));
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("experiments_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("experiments_get", experimentParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update and delete handlers forward the right verbs and bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: EXPERIMENT })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("experiments_update", {
      ...experimentParams,
      body: { properties: { enabledState: "Disabled" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { enabledState: "Disabled" },
    });
    const deleted = await server.callTool("experiments_delete", experimentParams);
    expect(deleted.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(deleted.content[0]?.text).toBe(JSON.stringify({ deleted: EXPERIMENT }));
  });

  test("unknown tools and invalid enums return error results", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const badEnum = await server.callTool("reports_get_latency_scorecards", {
      ...experimentParams,
      aggregationInterval: "Yearly",
    });
    expect(badEnum.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});
