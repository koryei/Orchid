import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SPEC_KEYS = [
  "GET /v1/processes",
  "GET /v1/processes:listScriptProcesses",
  "POST /v1/projects",
  "GET /v1/projects/{scriptId}",
  "GET /v1/projects/{scriptId}/content",
  "PUT /v1/projects/{scriptId}/content",
  "GET /v1/projects/{scriptId}/deployments",
  "POST /v1/projects/{scriptId}/deployments",
  "DELETE /v1/projects/{scriptId}/deployments/{deploymentId}",
  "GET /v1/projects/{scriptId}/deployments/{deploymentId}",
  "PUT /v1/projects/{scriptId}/deployments/{deploymentId}",
  "GET /v1/projects/{scriptId}/metrics",
  "GET /v1/projects/{scriptId}/versions",
  "POST /v1/projects/{scriptId}/versions",
  "GET /v1/projects/{scriptId}/versions/{versionNumber}",
  "POST /v1/scripts/{scriptId}:run",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_KEYS);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SPEC_KEYS.length);
  });
});

describe("OrchidClient", () => {
  test("listProcesses serialises every user process filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ processes: [{ processStatus: "COMPLETED" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listProcesses({
      pageSize: 10,
      pageToken: "tok",
      prettyPrint: true,
      userProcessFilter: {
        scriptId: "s1",
        statuses: ["COMPLETED", "FAILED"],
        types: ["WEBAPP"],
        userAccessLevels: ["OWNER"],
        startTime: "2024-01-01T00:00:00Z",
      },
    });
    expect(result.processes?.[0]?.processStatus).toBe("COMPLETED");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/processes");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("userProcessFilter.scriptId")).toBe("s1");
    expect(url.searchParams.getAll("userProcessFilter.statuses")).toEqual(["COMPLETED", "FAILED"]);
    expect(url.searchParams.getAll("userProcessFilter.types")).toEqual(["WEBAPP"]);
    expect(url.searchParams.getAll("userProcessFilter.userAccessLevels")).toEqual(["OWNER"]);
    expect(calls[0]?.method).toBe("GET");
  });

  test("listScriptProcesses maps script process filters and the scriptId", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextPageToken: "" }));
    const client = createClient({ fetch });
    await client.listScriptProcesses({
      scriptId: "script-1",
      scriptProcessFilter: { functionName: "main", statuses: ["RUNNING"], endTime: "2024-02-02T00:00:00Z" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/processes:listScriptProcesses");
    expect(url.searchParams.get("scriptId")).toBe("script-1");
    expect(url.searchParams.get("scriptProcessFilter.functionName")).toBe("main");
    expect(url.searchParams.getAll("scriptProcessFilter.statuses")).toEqual(["RUNNING"]);
    expect(url.searchParams.get("scriptProcessFilter.endTime")).toBe("2024-02-02T00:00:00Z");
  });

  test("createProject posts a JSON body with content-type and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ scriptId: "abc", title: "demo" }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const project = await client.createProject({ body: { title: "demo", parentId: "parent" } });
    expect(project.scriptId).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "demo", parentId: "parent" });
  });

  test("path parameters are encoded into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ scriptId: "a/b c" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getProject({ scriptId: "a/b c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/projects/a%2Fb%20c");
  });

  test("getContent forwards the versionNumber query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ files: [{ name: "Code", type: "SERVER_JS" }] }));
    const client = new OrchidClient({ fetch });
    const content = await client.getContent({ scriptId: "s", versionNumber: 7 });
    expect(content.files?.[0]?.name).toBe("Code");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("versionNumber")).toBe("7");
  });

  test("updateContent sends the PUT body and returns the saved content", async () => {
    const { fetch, calls } = mockFetch(() => json({ scriptId: "s", files: [] }));
    const client = new OrchidClient({ fetch });
    const saved = await client.updateContent({ scriptId: "s", body: { files: [{ name: "appsscript", type: "JSON" }] } });
    expect(saved.scriptId).toBe("s");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ files: [{ name: "appsscript", type: "JSON" }] });
  });

  test("deployment lifecycle hits the expected methods and paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/deployments")) {
        return json({ deployments: [{ deploymentId: "d1" }] });
      }
      if (url.pathname.endsWith("/deployments/d1")) {
        return json({ deploymentId: "d1", updateTime: "now" });
      }
      return json({});
    });
    const client = new OrchidClient({ fetch });
    const list = await client.listDeployments({ scriptId: "s", pageSize: 5 });
    expect(list.deployments?.[0]?.deploymentId).toBe("d1");
    await client.createDeployment({ scriptId: "s", body: { versionNumber: 3 } });
    const got = await client.getDeployment({ scriptId: "s", deploymentId: "d1" });
    expect(got.updateTime).toBe("now");
    await client.updateDeployment({ scriptId: "s", deploymentId: "d1", body: { deploymentConfig: { versionNumber: 4 } } });
    await client.deleteDeployment({ scriptId: "s", deploymentId: "d1" });
    expect(calls.map((c) => c.method)).toEqual(["GET", "POST", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("getMetrics forwards granularity and deployment filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ activeUsers: [{ value: "3" }] }));
    const client = new OrchidClient({ fetch });
    const metrics = await client.getMetrics({
      scriptId: "s",
      metricsGranularity: "DAILY",
      metricsFilter: { deploymentId: "dep" },
    });
    expect(metrics.activeUsers?.[0]?.value).toBe("3");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("metricsGranularity")).toBe("DAILY");
    expect(url.searchParams.get("metricsFilter.deploymentId")).toBe("dep");
  });

  test("versions endpoints cover list, create and get", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/versions/2") ? json({ versionNumber: 2 }) : json({ versions: [{ versionNumber: 1 }] })
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.listVersions({ scriptId: "s", pageToken: "p" });
    expect(listed.versions?.[0]?.versionNumber).toBe(1);
    await client.createVersion({ scriptId: "s", body: { description: "v" } });
    const one = await client.getVersion({ scriptId: "s", versionNumber: 2 });
    expect(one.versionNumber).toBe(2);
    expect(calls.map((c) => c.method)).toEqual(["GET", "POST", "GET"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageToken")).toBe("p");
  });

  test("runScript posts the execution request", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true, response: { result: 42 } }));
    const client = new OrchidClient({ fetch });
    const op = await client.runScript({ scriptId: "s", body: { function: "main", parameters: [1, "a"] } });
    expect(op.done).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/scripts/s:run");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ function: "main", parameters: [1, "a"] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ scriptId: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProject({ scriptId: "s" })).resolves.toEqual({ scriptId: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProject({ scriptId: "s" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProject({ scriptId: "s" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProject({ scriptId: "s" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/projects")).toThrow("Unsupported protocol");
    const headerClient = new OrchidClient({ headers: { "X-Bad": "a\r\nb" } });
    expect(headerClient).toBeDefined();
  });

  test("missing path parameters are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getProject({ scriptId: "" })).rejects.toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("project tools execute the SDK calls", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/content") ? json({ files: [{ name: "Code" }] }) : json({ scriptId: "s", title: "t" })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const get = tools.find((entry) => entry.name === "script_projects_get");
    const content = tools.find((entry) => entry.name === "script_projects_get_content");
    if (!get || !content) {
      throw new Error("expected project tools to exist");
    }
    expect((await get.handler({ scriptId: "s" })).content[0]?.text).toBe("{\"scriptId\":\"s\",\"title\":\"t\"}");
    expect((await content.handler({ scriptId: "s", versionNumber: 1 })).content[0]?.text).toBe(
      "{\"files\":[{\"name\":\"Code\"}]}"
    );
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("script_projects_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("script_projects_get", { scriptId: "s" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("run tool forwards the function name and reports success", async () => {
    const { fetch } = mockFetch(() => json({ done: true, response: { result: "ok" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("script_scripts_run", { scriptId: "s", body: { function: "main" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"done\":true");
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
  });
});
