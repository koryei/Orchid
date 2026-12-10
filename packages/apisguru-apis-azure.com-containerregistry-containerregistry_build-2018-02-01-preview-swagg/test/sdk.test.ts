import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type BuildTask,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SUB = "4385cf00-2d3a-425a-832f-f4285b1c9dce";
const RG = "myResourceGroup";
const REG = "myRegistry";
const TASK = "myBuildTask";
const STEP = "myStep";
const BUILD_ID = "0accec26-d6de-4757-8e74-d080f38eaaab";

const scope = { subscriptionId: SUB, resourceGroupName: RG, registryName: REG };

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/buildTasks`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/queueBuild`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBuildTasks sends filter, skipToken and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listBuildTasks(scope, { filter: "alias eq 'myalias'", skipToken: "tok" });
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerRegistry/registries/${REG}/buildTasks`
    );
    expect(url.searchParams.get("$filter")).toBe("alias eq 'myalias'");
    expect(url.searchParams.get("$skipToken")).toBe("tok");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBuildTask PUTs the JSON body to the task path", async () => {
    const task: BuildTask = {
      location: "eastus",
      properties: {
        alias: "myalias",
        platform: { osType: "Linux", cpu: 2 },
        sourceRepository: {
          sourceControlType: "Github",
          repositoryUrl: "https://github.com/Azure/azure-rest-api-specs",
        },
      },
    };
    const { fetch, calls } = mockFetch(() => json(task, 201));
    const client = createClient({ fetch, apiVersion: "2018-02-01-preview" });
    const created = await client.createBuildTask({ ...scope, buildTaskName: TASK }, task);
    expect(created).toEqual(task);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toContain(`/buildTasks/${TASK}?api-version=2018-02-01-preview`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(task);
  });

  test("deleteBuildTask tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteBuildTask({ ...scope, buildTaskName: TASK })).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listBuilds forwards top as an integer query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: BUILD_ID }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listBuilds(scope, { top: 10 });
    expect(result.value?.[0]?.name).toBe(BUILD_ID);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("getBuildLogLink and cancelBuild post to nested build actions", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getLogLink")
        ? json({ logLink: "https://logs.test/raw" })
        : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    const log = await client.getBuildLogLink({ ...scope, buildId: BUILD_ID });
    expect(log.logLink).toBe("https://logs.test/raw");
    await client.cancelBuild({ ...scope, buildId: BUILD_ID });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(`/builds/${BUILD_ID}/getLogLink`);
    expect(calls[1]?.url).toContain(`/builds/${BUILD_ID}/cancel`);
  });

  test("queueBuild posts the request body and returns the queued build", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUILD_ID, properties: { status: "Queued" } }));
    const client = new OrchidClient({ fetch });
    const body = { type: "BuildTask", buildTaskName: TASK };
    const queued = await client.queueBuild(scope, body);
    expect(queued?.properties?.status).toBe("Queued");
    expect(calls[0]?.url).toContain("/queueBuild?api-version=2018-02-01-preview");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBuildSteps({ ...scope, buildTaskName: TASK })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBuild({ ...scope, buildId: BUILD_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBuildTask({ ...scope, buildTaskName: TASK })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBuildArguments({ ...scope, buildTaskName: TASK, stepName: STEP })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listSourceRepositoryProperties({ ...scope, buildTaskName: TASK }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unknown path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/builds", {})).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/builds", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("fillPath URL-encodes substituted values", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "one two", y: "sla/sh" })).toBe("/a/one%20two/b/sla%2Fsh");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("build_tasks_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TASK, location: "eastus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "build_tasks_get");
    if (!tool) {
      throw new Error("build_tasks_get tool missing");
    }
    const result = await tool.handler({ ...scope, buildTaskName: TASK });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(TASK);
    expect(calls[0]?.url).toContain(`/buildTasks/${TASK}`);
  });

  test("builds_update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("builds_update", { ...scope, buildId: BUILD_ID, body: { wrong: true } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("builds_update", {
      ...scope,
      buildId: BUILD_ID,
      body: { isArchiveEnabled: true },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("build_steps_delete handler returns a deleted marker", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("build_steps_delete", { ...scope, buildTaskName: TASK, stepName: STEP });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toContain("containerregistry");
  });
});
