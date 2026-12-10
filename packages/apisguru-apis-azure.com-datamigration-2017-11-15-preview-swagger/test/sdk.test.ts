import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const serviceParams = { subscriptionId: "sub-1", groupName: "rg-1", serviceName: "svc-1" };
const projectParams = { ...serviceParams, projectName: "proj-1" };
const taskParams = { ...projectParams, taskName: "task-1" };

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/services");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}/cancel"
    );
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.DataMigration/services/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.DataMigration/services/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DataMigration/operations");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("servicesGet fills path parameters and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "svc-1", location: "westus" }));
    const client = createClient({ fetch, token: "secret-token" });
    const result = await client.servicesGet({ ...serviceParams, serviceName: "svc/one" });
    expect(result.name).toBe("svc-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DataMigration/services/svc%2Fone"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("a path template placeholder is never sent literally", () => {
    const client = new OrchidClient();
    for (const entry of SDK_ENDPOINTS) {
      const params: Record<string, string> = {
        subscriptionId: "s",
        groupName: "g",
        serviceName: "n",
        projectName: "p",
        taskName: "t",
        location: "l",
      };
      const url = client.buildUrl(entry.path, params);
      expect(url.pathname.includes("{")).toBe(false);
      expect(url.pathname.startsWith("/subscriptions/s/") || url.pathname.startsWith("/providers/")).toBe(true);
    }
  });

  test("servicesCreateOrUpdate sends the JSON body and content type", async () => {
    const body = { location: "westus", properties: { virtualSubnetId: "subnet-1" } };
    const { fetch, calls } = mockFetch(() => json({ name: "svc-1", ...body }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesCreateOrUpdate({ ...serviceParams, body });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("servicesDelete forwards deleteRunningTasks as a query parameter and tolerates empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.servicesDelete({ ...serviceParams, deleteRunningTasks: true })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("deleteRunningTasks")).toBe("true");
  });

  test("tasksGet forwards $expand and returns the decoded task", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "task-1", properties: { taskType: "Migrate.SqlServer.SqlDb" } })
    );
    const client = new OrchidClient({ fetch });
    const task = await client.tasksGet({ ...taskParams, expand: "output" });
    expect(task.properties?.taskType).toBe("Migrate.SqlServer.SqlDb");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("output");
  });

  test("projectsList and tasksList return OData pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "proj-1" }] }) : json({ value: [{ name: "task-1" }] })
    );
    const client = new OrchidClient({ fetch });
    expect((await client.projectsList(serviceParams)).value?.[0]?.name).toBe("proj-1");
    expect((await client.tasksList({ ...projectParams, taskType: "Migration" })).value?.[0]?.name).toBe("task-1");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("taskType")).toBe("Migration");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesList({ subscriptionId: "sub-1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.servicesCheckStatus(serviceParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.projectsGet(projectParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usagesList({ subscriptionId: "sub-1", location: "westus" })).rejects.toThrow(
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
    await expect(client.servicesStart(serviceParams, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DataMigration/operations")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/skus")).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("services_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("services_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_get", serviceParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("tasks_cancel handler posts to the cancel action", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "task-1", properties: { state: "Canceled" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tasks_cancel", taskParams);
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/tasks/task-1/cancel")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
