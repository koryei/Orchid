import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataMigrationClient,
  SDK_ENDPOINTS,
  createClient,
  type DataMigrationService,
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
const RG = "DmsSdkRg";
const SVC = "DmsSdkService";
const PROJ = "DmsSdkProject";
const TASK = "DmsSdkTask";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /providers/Microsoft.DataMigration/operations");
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}/cancel`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DataMigrationClient", () => {
  test("listOperations targets the management host with api-version and auth header", async () => {
    const payload = { value: [{ name: "Microsoft.DataMigration/services/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DataMigrationClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DataMigration/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-15-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("service CRUD fills path parameters and forwards JSON bodies", async () => {
    const service: DataMigrationService = {
      location: "southcentralus",
      properties: { virtualSubnetId: "/subscriptions/x/virtualNetworks/vn/subnets/default" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...service, name: SVC }) : call === 2 ? json({ ...service, name: SVC }, 201) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const got = await client.getService(SUB, RG, SVC);
    expect(got.name).toBe(SVC);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DataMigration/services/${SVC}`
    );

    const created = await client.createOrUpdateService(SUB, RG, SVC, service);
    expect(created.name).toBe(SVC);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(service);

    const deleted = await client.deleteService(SUB, RG, SVC, { deleteRunningTasks: true });
    expect(deleted.status).toBe(204);
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("deleteRunningTasks")).toBe("true");
  });

  test("task listing forwards taskType and get forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new DataMigrationClient({ fetch });
    await client.listTasks(SUB, RG, SVC, PROJ, { taskType: "ConnectToTarget.SqlDb" });
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DataMigration/services/${SVC}/projects/${PROJ}/tasks`
    );
    expect(listUrl.searchParams.get("taskType")).toBe("ConnectToTarget.SqlDb");

    await client.getTask(SUB, RG, SVC, PROJ, TASK, { expand: "input" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("input");
  });

  test("start and stop surface long-running operation headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response("", { status: 202, headers: { Location: "https://management.azure.com/op/1", "Retry-After": "30" } })
    );
    const client = new DataMigrationClient({ fetch });
    const started = await client.startService(SUB, RG, SVC);
    expect(started.status).toBe(202);
    expect(started.retryAfter).toBe("30");
    expect(started.location).toBe("https://management.azure.com/op/1");
    const stopped = await client.stopService(SUB, RG, SVC);
    expect(stopped.status).toBe(202);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/stop")).toBe(true);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new DataMigrationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices(SUB)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DataMigrationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSkus(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DataMigrationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getService(SUB, "..", SVC)).rejects.toThrow("Path traversal segment rejected");

    const malformed = new DataMigrationClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new DataMigrationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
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
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new DataMigrationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DataMigrationClient({ fetch }));
    const invalid = await server.callTool("services_get", { subscriptionId: "", groupName: RG, serviceName: SVC });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_get", {
      subscriptionId: SUB,
      groupName: RG,
      serviceName: SVC,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("tasks_cancel tool executes and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TASK, properties: { state: "Canceled" } }));
    const server = createMcpServer(new DataMigrationClient({ fetch }));
    const result = await server.callTool("tasks_cancel", {
      subscriptionId: SUB,
      groupName: RG,
      serviceName: SVC,
      projectName: PROJ,
      taskName: TASK,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/tasks/${TASK}/cancel`)).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
