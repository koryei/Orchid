import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DockerBuildStep,
  type FetchLike,
  type Run,
  type RunListResult,
  type SourceUploadDefinition,
  type Task,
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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "myResourceGroup",
  registryName: "myRegistry",
};

const REGISTRY_PATH =
  "/subscriptions/sub-1/resourceGroups/myResourceGroup/providers/Microsoft.ContainerRegistry/registries/myRegistry";

const TEMPLATE_REGISTRY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ContainerRegistry/registries/{registryName}";

const RUN: Run = {
  id: `${REGISTRY_PATH}/runs/0accec26`,
  name: "0accec26",
  type: "Microsoft.ContainerRegistry/registries/runs",
  properties: { runId: "0accec26", status: "Succeeded", provisioningState: "Succeeded" },
};

const DOCKER_STEP: DockerBuildStep = {
  type: "Docker",
  dockerFilePath: "src/DockerFile",
  contextPath: "src",
};

const TASK: Task = {
  id: `${REGISTRY_PATH}/tasks/myTask`,
  name: "myTask",
  location: "eastus",
  type: "Microsoft.ContainerRegistry/registries/tasks",
  properties: {
    platform: { os: "Linux", architecture: "amd64" },
    step: DOCKER_STEP,
    status: "Enabled",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`POST ${TEMPLATE_REGISTRY_PATH}/listBuildSourceUploadUrl`);
    expect(keys).toContain(`GET ${TEMPLATE_REGISTRY_PATH}/runs`);
    expect(keys).toContain(`GET ${TEMPLATE_REGISTRY_PATH}/runs/{runId}`);
    expect(keys).toContain(`PATCH ${TEMPLATE_REGISTRY_PATH}/runs/{runId}`);
    expect(keys).toContain(`POST ${TEMPLATE_REGISTRY_PATH}/runs/{runId}/cancel`);
    expect(keys).toContain(`POST ${TEMPLATE_REGISTRY_PATH}/runs/{runId}/listLogSasUrl`);
    expect(keys).toContain(`POST ${TEMPLATE_REGISTRY_PATH}/scheduleRun`);
    expect(keys).toContain(`GET ${TEMPLATE_REGISTRY_PATH}/tasks`);
    expect(keys).toContain(`DELETE ${TEMPLATE_REGISTRY_PATH}/tasks/{taskName}`);
    expect(keys).toContain(`GET ${TEMPLATE_REGISTRY_PATH}/tasks/{taskName}`);
    expect(keys).toContain(`PATCH ${TEMPLATE_REGISTRY_PATH}/tasks/{taskName}`);
    expect(keys).toContain(`PUT ${TEMPLATE_REGISTRY_PATH}/tasks/{taskName}`);
    expect(keys).toContain(`POST ${TEMPLATE_REGISTRY_PATH}/tasks/{taskName}/listDetails`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("registriesGetBuildSourceUploadUrl posts to listBuildSourceUploadUrl", async () => {
    const payload: SourceUploadDefinition = {
      relativePath: "source/201802130000/source.tar.gz",
      uploadUrl: "https://registrystorageaccount.blob.core.windows.net/source?sig=abc",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.registriesGetBuildSourceUploadUrl(SCOPE);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${REGISTRY_PATH}/listBuildSourceUploadUrl`);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("runsList sends $filter and $top query parameters", async () => {
    const payload: RunListResult = { value: [RUN], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.runsList({ ...SCOPE, filter: "status eq 'Succeeded'", top: 10 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${REGISTRY_PATH}/runs`);
    expect(url.searchParams.get("$filter")).toBe("status eq 'Succeeded'");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("runsGet and runsGetLogSasUrl hit the run sub-resources", async () => {
    const logResult = { logLink: "https://registrystorageaccount.blob.core.windows.net/logs/rawtext.log" };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listLogSasUrl") ? json(logResult) : json(RUN)
    );
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await expect(client.runsGet({ ...SCOPE, runId: "run 1" })).resolves.toEqual(RUN);
    await expect(client.runsGetLogSasUrl({ ...SCOPE, runId: "run 1" })).resolves.toEqual(logResult);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/runs/run%201`);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/runs/run%201/listLogSasUrl`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("runsUpdate issues PATCH with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.runsUpdate({ ...SCOPE, runId: "r1" }, { isArchiveEnabled: true });
    expect(result).toEqual(RUN);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ isArchiveEnabled: true }));
  });

  test("runsCancel tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.runsCancel({ ...SCOPE, runId: "r1" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/runs/r1/cancel`);
  });

  test("registriesScheduleRun posts the run request body", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN));
    const client = new OrchidClient({ fetch });
    const result = await client.registriesScheduleRun(SCOPE, {
      type: "DockerBuildRequest",
      isArchiveEnabled: false,
    });
    expect(result).toEqual(RUN);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/scheduleRun`);
    expect(calls[0]?.body).toBe(JSON.stringify({ type: "DockerBuildRequest", isArchiveEnabled: false }));
  });

  test("task CRUD operations use the right verbs on the task path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2 ? json(TASK) : call === 1 ? json({ value: [TASK] }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.tasksList(SCOPE);
    expect(list.value).toHaveLength(1);
    const created = await client.tasksCreate({ ...SCOPE, taskName: "myTask" }, TASK);
    expect(created).toEqual(TASK);
    await expect(client.tasksDelete({ ...SCOPE, taskName: "myTask" })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tasks`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tasks/myTask`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tasks/myTask`);
  });

  test("tasksGetDetails posts to listDetails", async () => {
    const { fetch, calls } = mockFetch(() => json(TASK));
    const client = new OrchidClient({ fetch });
    await expect(client.tasksGetDetails({ ...SCOPE, taskName: "myTask" })).resolves.toEqual(TASK);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tasks/myTask/listDetails`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RUN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.runsGet({ ...SCOPE, runId: "r1" })).resolves.toEqual(RUN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tasksList(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tasksList(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tasksList(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/runs")).toThrow("Unsupported protocol");
    expect(() =>
      client.runsGet({ subscriptionId: "", resourceGroupName: "rg", registryName: "myRegistry", runId: "r1" })
    ).toThrow("Missing required path parameter");
  });

  test("sanitizes CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(RUN));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.runsGet({ ...SCOPE, runId: "r1" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tasksList(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("runs_list handler executes the SDK call and serializes the payload", async () => {
    const payload: RunListResult = { value: [RUN] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "runs_list");
    if (!tool) {
      throw new Error("runs_list tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("tasks_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tasks_get", { ...SCOPE });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("tasks_get", { ...SCOPE, taskName: "myTask" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("tasks_create handler forwards the body and returns the task", async () => {
    const { fetch, calls } = mockFetch(() => json(TASK, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tasks_create", {
      ...SCOPE,
      taskName: "myTask",
      body: {
        location: "eastus",
        properties: {
          platform: { os: "Linux", architecture: "amd64" },
          step: { type: "Docker", dockerFilePath: "src/DockerFile" },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TASK));
    expect(calls[0]?.method).toBe("PUT");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.location).toBe("eastus");
    expect(sent.properties.platform.os).toBe("Linux");
    expect(sent.properties.step.dockerFilePath).toBe("src/DockerFile");
  });

  test("runs_cancel handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("runs_cancel", { ...SCOPE, runId: "r1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
