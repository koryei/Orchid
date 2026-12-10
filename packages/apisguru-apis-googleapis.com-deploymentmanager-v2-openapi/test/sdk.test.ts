import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DeploymentManagerClient,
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

const BASE = "https://deploymentmanager.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /deploymentmanager/v2/projects/{project}/global/deployments");
    expect(keys).toContain("PUT /deploymentmanager/v2/projects/{project}/global/deployments/{deployment}");
    expect(keys).toContain(
      "POST /deploymentmanager/v2/projects/{project}/global/deployments/{resource}/setIamPolicy"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DeploymentManagerClient", () => {
  test("deploymentsList sends GET with filter and paging query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ deployments: [{ name: "web" }], nextPageToken: "n1" }));
    const client = new DeploymentManagerClient({ fetch });
    const result = await client.deploymentsList("proj-1", { filter: "name eq web", maxResults: 10, pageToken: "t0" });
    expect(result.deployments?.[0]?.name).toBe("web");
    expect(result.nextPageToken).toBe("n1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/deploymentmanager/v2/projects/proj-1/global/deployments");
    expect(url.searchParams.get("filter")).toBe("name eq web");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("t0");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deploymentsInsert posts a JSON body and returns the operation", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "operation-1", status: "PENDING", operationType: "insert" })
    );
    const client = createClient({ fetch, accessToken: "secret-token" });
    const operation = await client.deploymentsInsert(
      "proj-1",
      { name: "web", target: { config: { content: "resources: []" } } },
      { preview: true, createPolicy: "ACQUIRE" }
    );
    expect(operation.status).toBe("PENDING");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("preview")).toBe("true");
    expect(url.searchParams.get("createPolicy")).toBe("ACQUIRE");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "web",
      target: { config: { content: "resources: []" } },
    });
  });

  test("deploymentsGet and deploymentsDelete address the templated deployment path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? json({ name: "operation-2", status: "RUNNING" })
        : json({ name: "web", selfLink: `${BASE}/deployments/web` })
    );
    const client = new DeploymentManagerClient({ fetch });
    const deployment = await client.deploymentsGet("proj-1", "web");
    expect(deployment.name).toBe("web");
    const deleted = await client.deploymentsDelete("proj-1", "web", { deletePolicy: "ABANDON" });
    expect(deleted.status).toBe("RUNNING");
    const getUrl = new URL(calls[0]?.url ?? "");
    expect(getUrl.pathname).toBe("/deploymentmanager/v2/projects/proj-1/global/deployments/web");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("deletePolicy")).toBe("ABANDON");
  });

  test("manifestsGet encodes path parameters safely", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "manifest-1", id: "42" }));
    const client = new DeploymentManagerClient({ fetch });
    const manifest = await client.manifestsGet("proj-1", "web", "manifest-2024/01");
    expect(manifest.id).toBe("42");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/deploymentmanager/v2/projects/proj-1/global/deployments/web/manifests/manifest-2024%2F01"
    );
  });

  test("deploymentsSetIamPolicy posts the policy body and returns the policy", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ version: 3, etag: "abc", bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] })
    );
    const client = new DeploymentManagerClient({ fetch, apiKey: "api-key-1" });
    const policy = await client.deploymentsSetIamPolicy("proj-1", "web", {
      policy: { version: 3, bindings: [{ role: "roles/viewer" }] },
    });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/deploymentmanager/v2/projects/proj-1/global/deployments/web/setIamPolicy");
    expect(url.searchParams.get("key")).toBe("api-key-1");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policy: { version: 3, bindings: [{ role: "roles/viewer" }] } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new DeploymentManagerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList("proj-1")).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "backend down" } }, 503));
    const client = new DeploymentManagerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.typesList("proj-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "backend down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new DeploymentManagerClient({ fetch, maxRetries: 3 });
    await expect(client.operationsGet("proj-1", "op-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DeploymentManagerClient({ fetch, maxRetries: 0 });
    await expect(client.resourcesList("proj-1", "web")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DeploymentManagerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.deploymentsGet("proj-1", "web", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new DeploymentManagerClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/deploymentmanager/v2/projects/{project}/global/types", { project: "p" })).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new DeploymentManagerClient({ baseUrl: BASE });
    expect(() => httpClient.buildUrl("/deploymentmanager/v2/projects/{project}/global/types")).toThrow(
      "Missing path parameter: project"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /deploymentmanager/v2/projects/{project}/global/operations");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("manifests_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ manifests: [{ name: "manifest-1" }] }));
    const tools = createMcpTools(new DeploymentManagerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "manifests_list");
    if (!tool) {
      throw new Error("manifests_list tool missing");
    }
    const result = await tool.handler({ project: "proj-1", deployment: "web", maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"manifests":[{"name":"manifest-1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("5");
  });

  test("deployments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new DeploymentManagerClient({ fetch }));
    const invalid = await server.callTool("deployments_get", { project: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("deployments_get", { project: "proj-1", deployment: "web" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new DeploymentManagerClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
    expect(server.name).toBe("apisguru-apis-googleapis.com-deploymentmanager-v2-openapi");
  });
});
