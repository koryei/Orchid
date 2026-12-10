import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerRegistryBuildClient,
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

const SUBSCRIPTION = "4385cf00-2d3a-425a-832f-f4285b1c9dce";
const RESOURCE_GROUP = "myResourceGroup";
const REGISTRY = "myRegistry";
const TASK = "myTask";
const RUN_ID = "0accec26-d6de-4757-8e74-d080f38eaaab";
const BASE = "https://management.azure.com";
const REGISTRY_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerRegistry/registries/${REGISTRY}`;
const REGISTRY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";

function scoped(fetchImpl: FetchLike): ContainerRegistryBuildClient {
  return new ContainerRegistryBuildClient({
    baseUrl: BASE,
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    registryName: REGISTRY,
    fetch: fetchImpl,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${REGISTRY_TEMPLATE}/listBuildSourceUploadUrl`,
      `GET ${REGISTRY_TEMPLATE}/runs`,
      `GET ${REGISTRY_TEMPLATE}/runs/{runId}`,
      `PATCH ${REGISTRY_TEMPLATE}/runs/{runId}`,
      `POST ${REGISTRY_TEMPLATE}/runs/{runId}/cancel`,
      `POST ${REGISTRY_TEMPLATE}/runs/{runId}/listLogSasUrl`,
      `POST ${REGISTRY_TEMPLATE}/scheduleRun`,
      `GET ${REGISTRY_TEMPLATE}/tasks`,
      `DELETE ${REGISTRY_TEMPLATE}/tasks/{taskName}`,
      `GET ${REGISTRY_TEMPLATE}/tasks/{taskName}`,
      `PATCH ${REGISTRY_TEMPLATE}/tasks/{taskName}`,
      `PUT ${REGISTRY_TEMPLATE}/tasks/{taskName}`,
      `POST ${REGISTRY_TEMPLATE}/tasks/{taskName}/listDetails`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(13);
  });
});

describe("ContainerRegistryBuildClient", () => {
  test("listRuns sends GET with api-version, OData query and bearer auth", async () => {
    const payload = { value: [{ name: RUN_ID, properties: { status: "Succeeded" } }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ContainerRegistryBuildClient({
      baseUrl: BASE,
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
      token: "secret-token",
      fetch,
    });
    await expect(client.listRuns({ $filter: "status eq 'Succeeded'", $top: 10 })).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`${REGISTRY_PATH}/runs`);
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(url.searchParams.get("$filter")).toBe("status eq 'Succeeded'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getRun resolves the runId path parameter and updateRun PATCHes the body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: RUN_ID }) : json({ name: RUN_ID, properties: { isArchiveEnabled: true } })
    );
    const client = scoped(fetch);
    await expect(client.getRun({ runId: RUN_ID })).resolves.toEqual({ name: RUN_ID });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/runs/${RUN_ID}`);

    await expect(client.updateRun({ runId: RUN_ID }, { isArchiveEnabled: true })).resolves.toEqual({
      name: RUN_ID,
      properties: { isArchiveEnabled: true },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ isArchiveEnabled: true });
  });

  test("cancelRun accepts 202 with no body and getRunLogSasUrl returns the log link", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response(null, { status: 202 })
        : json({ logLink: "https://storage.example/logs/rawtext.log" })
    );
    const client = createClient({
      baseUrl: BASE,
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
      fetch,
    });
    await expect(client.cancelRun({ runId: RUN_ID })).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/runs/${RUN_ID}/cancel`);
    await expect(client.getRunLogSasUrl({ runId: RUN_ID })).resolves.toEqual({
      logLink: "https://storage.example/logs/rawtext.log",
    });
    expect(calls[1]?.method).toBe("POST");
  });

  test("getBuildSourceUploadUrl and scheduleRun POST their bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ relativePath: "source/201802130000/b52f12d8.tar.gz", uploadUrl: "https://blob.example/source" })
        : json({ name: RUN_ID, properties: { status: "Succeeded" } }, 202)
    );
    const client = scoped(fetch);
    await expect(client.getBuildSourceUploadUrl()).resolves.toEqual({
      relativePath: "source/201802130000/b52f12d8.tar.gz",
      uploadUrl: "https://blob.example/source",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/listBuildSourceUploadUrl`);

    await expect(
      client.scheduleRun({}, { type: "DockerBuildRequest", isArchiveEnabled: true })
    ).resolves.toEqual({ name: RUN_ID, properties: { status: "Succeeded" } });
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      type: "DockerBuildRequest",
      isArchiveEnabled: true,
    });
  });

  test("task CRUD covers list, get, create, update, details and delete", async () => {
    const details = {
      name: TASK,
      properties: { step: { type: "Docker", contextPath: "dockerfiles" } },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ value: [{ name: TASK, location: "eastus" }] });
      }
      if (call === 2) {
        return json({ name: TASK, location: "eastus" });
      }
      if (call === 3) {
        return json({ name: TASK, location: "eastus", properties: { status: "Enabled" } }, 201);
      }
      if (call === 4) {
        return json({ name: TASK, properties: { status: "Disabled" } });
      }
      if (call === 5) {
        return json(details);
      }
      return new Response(null, { status: 204 });
    });
    const client = scoped(fetch);

    await expect(client.listTasks()).resolves.toEqual({ value: [{ name: TASK, location: "eastus" }] });
    await expect(client.getTask({ taskName: TASK })).resolves.toEqual({ name: TASK, location: "eastus" });
    await expect(client.createTask({ taskName: TASK }, { location: "eastus" })).resolves.toEqual({
      name: TASK,
      location: "eastus",
      properties: { status: "Enabled" },
    });
    await expect(
      client.updateTask({ taskName: TASK }, { properties: { status: "Disabled" } })
    ).resolves.toEqual({ name: TASK, properties: { status: "Disabled" } });
    await expect(client.getTaskDetails({ taskName: TASK })).resolves.toEqual(details);
    await expect(client.deleteTask({ taskName: TASK })).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "POST", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tasks/${TASK}`);
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tasks/${TASK}/listDetails`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ContainerRegistryBuildClient({
      baseUrl: BASE,
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listRuns()).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const failing = scoped(down.fetch);
    const error = await failing.listTasks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(down.calls).toHaveLength(3);
  });

  test("rejects path traversal, CRLF injection, cross-origin bases and missing scope", async () => {
    const client = scoped(mockFetch(() => json({})).fetch);
    expect(() => client.buildUrl("/tasks/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/tasks", { taskName: "a\r\nHost: evil" })).toThrow("Invalid CRLF sequence");
    expect(() =>
      new ContainerRegistryBuildClient({ baseUrl: "ftp://example.test" }).buildUrl("/tasks")
    ).toThrow("Unsupported protocol");
    await expect(
      new ContainerRegistryBuildClient({ fetch: mockFetch(() => json({})).fetch }).listTasks()
    ).rejects.toThrow("subscriptionId is required");
    await expect(
      new ContainerRegistryBuildClient({
        baseUrl: BASE,
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        registryName: REGISTRY,
        fetch: mockFetch(() => json({ message: "boom" }, 500)).fetch,
        maxRetries: 0,
      }).getTask({ taskName: TASK })
    ).rejects.toThrow("HTTP 500");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tasks_get handler executes the SDK call through the tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TASK, location: "eastus" }));
    const tools = createMcpTools(scoped(fetch));
    const tool = tools.find((entry) => entry.name === "tasks_get");
    if (!tool) {
      throw new Error("tasks_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
      taskName: TASK,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: TASK, location: "eastus" }));
    expect(calls).toHaveLength(1);
  });

  test("runs_list validates the schema and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json("unauthorized", 401));
    const server = createMcpServer(scoped(fetch));
    const invalid = await server.callTool("runs_list", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("runs_list", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("runs_cancel tool forwards the path scope and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(scoped(fetch));
    const result = await server.callTool("runs_cancel", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
      runId: RUN_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/runs/${RUN_ID}/cancel`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
