import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DockerBuildRequest,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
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
const REGISTRY = "myRegistry";
const RG = "myResourceGroup";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerRegistry/registries/${REGISTRY}`;
const scope = { subscriptionId: SUB, resourceGroupName: RG, registryName: REGISTRY };
const SPEC_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      `PATCH ${SPEC_BASE}/runs/{runId}`
    );
  });
});

describe("OrchidClient", () => {
  test("registriesGetBuildSourceUploadUrl posts api-version and decodes the payload", async () => {
    const payload = { relativePath: "source/1.tar.gz", uploadUrl: "https://example.test/upload" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.registriesGetBuildSourceUploadUrl(scope)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${BASE}/listBuildSourceUploadUrl`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("runsList forwards $filter and $top", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.runsList({ resourceGroupName: RG, registryName: REGISTRY, filter: "contains(task, 'myTask')", top: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/runs`);
    expect(url.searchParams.get("$filter")).toBe("contains(task, 'myTask')");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("runsUpdate PATCHes the JSON body and runsGetLogSasUrl posts", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listLogSasUrl") ? json({ logLink: "https://example.test/log" }) : json({ name: "run1" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const updated = await client.runsUpdate(scope, "run1", { isArchiveEnabled: true });
    expect(updated.name).toBe("run1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/runs/run1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ isArchiveEnabled: true });
    const logs = await client.runsGetLogSasUrl(scope, "run1");
    expect(logs.logLink).toBe("https://example.test/log");
    expect(calls[1]?.method).toBe("POST");
  });

  test("runsCancel and taskRunsDelete accept empty 202/204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.runsCancel(scope, "run1")).resolves.toBeUndefined();
    await expect(client.taskRunsDelete(scope, "myRun")).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/runs/run1/cancel`);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/taskRuns/myRun`);
  });

  test("registriesScheduleRun and taskRunsCreate send JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "run" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scheduleRequest: DockerBuildRequest = {
      type: "DockerBuildRequest",
      dockerFilePath: "Dockerfile",
      platform: { os: "Linux" },
    };
    await client.registriesScheduleRun(scope, scheduleRequest);
    await client.taskRunsCreate(scope, "myRun", { location: "westus", properties: { forceUpdateTag: "v1" } });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/scheduleRun`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(scheduleRequest);
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/taskRuns/myRun`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "westus", properties: { forceUpdateTag: "v1" } });
  });

  test("tasks helpers address task scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listDetails")) return json({ name: "myTask", location: "eastus" });
      if (url.pathname.endsWith("/tasks/myTask")) return json({ name: "myTask", location: "eastus" });
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.tasksList(scope);
    const task = await client.tasksGet(scope, "myTask");
    expect(task.name).toBe("myTask");
    const details = await client.tasksGetDetails(scope, "myTask");
    expect(details.name).toBe("myTask");
    await client.tasksDelete(scope, "myTask");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname.replace(BASE, "")}`)).toEqual([
      "GET /tasks",
      "GET /tasks/myTask",
      "POST /tasks/myTask/listDetails",
      "DELETE /tasks/myTask",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable", message: "nope" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.taskRunsList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "nope" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized", message: "denied" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.tasksList(scope)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.taskRunsList(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, CRLF path parameters and missing subscription ids", () => {
    const fetch = mockFetch(() => json({})).fetch;
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test", fetch }).buildUrl("/runs")).toThrow(
      "Unsupported protocol"
    );
    const scoped = new OrchidClient({ fetch, subscriptionId: SUB });
    expect(() => scoped.runsGet({ resourceGroupName: RG, registryName: REGISTRY }, "a\r\nb")).toThrow("CRLF");
    expect(() => scoped.runsGet({ resourceGroupName: RG, registryName: REGISTRY }, "../../etc")).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ fetch }).tasksList({ resourceGroupName: RG, registryName: REGISTRY })).toThrow(
      "subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("runs_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "run1", properties: { runId: "run1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "runs_get");
    if (!tool) {
      throw new Error("runs_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, registryName: REGISTRY, runId: "run1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "run1", properties: { runId: "run1" } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/runs/run1`);
  });

  test("tasks_create handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest", message: "bad" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("tasks_create", { resourceGroupName: RG, registryName: REGISTRY });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("tasks_create", {
      resourceGroupName: RG,
      registryName: REGISTRY,
      taskName: "myTask",
      body: { location: "eastus", properties: { platform: { os: "Linux" }, step: { type: "Docker" } } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
