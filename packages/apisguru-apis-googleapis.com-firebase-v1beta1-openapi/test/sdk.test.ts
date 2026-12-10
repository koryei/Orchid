import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FirebaseClient,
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

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("DELETE /v1beta1/{name}");
    expect(keys).toContain("PATCH /v1beta1/{name}");
    expect(keys).toContain("POST /v1beta1/{project}:addFirebase");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("FirebaseClient", () => {
  test("listProjects hits /v1beta1/projects and forwards paging params", async () => {
    const payload = { results: [{ projectId: "demo", projectNumber: "123" }], nextPageToken: "t2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new FirebaseClient({ fetch });
    const result = await client.listProjects({ pageSize: 5, pageToken: "t1", showDeleted: true });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://firebase.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("showDeleted")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and injected into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = createClient({ fetch });
    await client.removeWebApp({
      name: "projects/demo/webApps/app 1",
      body: { immediate: true },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/webApps/app%201:remove");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ immediate: true }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("patchWebApp sends PATCH with updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/webApps/a1" }));
    const client = new FirebaseClient({ fetch });
    const app = await client.patchWebApp({
      name: "projects/demo/webApps/a1",
      updateMask: "displayName",
      body: { displayName: "Renamed" },
    });
    expect(app.name).toBe("projects/demo/webApps/a1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("displayName");
    expect(calls[0]?.body).toBe(JSON.stringify({ displayName: "Renamed" }));
  });

  test("google system params map to their wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new FirebaseClient({ fetch });
    await client.listAvailableLocations({
      parent: "projects/demo",
      xgafv: "2",
      prettyPrint: false,
      quotaUser: "quota-a",
      accessToken: "token-a",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/availableLocations");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota-a");
    expect(url.searchParams.get("access_token")).toBe("token-a");
  });

  test("authorization header comes from getAuthHeader", async () => {
    const { fetch, calls } = mockFetch(() => json({ projectInfo: [] }));
    const client = new FirebaseClient({ fetch, getAuthHeader: () => "Bearer abc" });
    await client.listAvailableProjects();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ apps: [] })
    );
    const client = new FirebaseClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchApps({ parent: "projects/demo" })).resolves.toEqual({ apps: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new FirebaseClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listShaCertificates({ parent: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new FirebaseClient({ fetch, maxRetries: 3 });
    await expect(client.listWebApps({ parent: "projects/demo" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const client = new FirebaseClient({ fetch, maxRetries: 0 });
    await expect(client.getWebAppConfig({ name: "projects/demo/webApps/a1" })).rejects.toThrow(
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
    const client = new FirebaseClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listProjects({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new FirebaseClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/projects")).toThrow("Unsupported protocol");
    const httpsClient = new FirebaseClient();
    expect(() => httpsClient.buildUrl("/v1beta1/{parent}/webApps")).toThrow(
      "Missing required path parameter: parent"
    );
  });

  test("rejects path traversal segments in path parameters", () => {
    const client = new FirebaseClient();
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "projects/.." })).toThrow(
      "Unsafe path parameter segment"
    );
  });

  test("invoke rejects unknown operation ids", async () => {
    const client = new FirebaseClient();
    await expect(client.invoke("firebase.unknown.op")).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("getConfig tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ appId: "1:2:web:abc", apiKey: "k" }));
    const tools = createMcpTools(new FirebaseClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firebase_projects_webApps_getConfig");
    if (!tool) {
      throw new Error("getConfig tool missing");
    }
    const result = await tool.handler({ name: "projects/demo/webApps/a1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ appId: "1:2:web:abc", apiKey: "k" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/demo/webApps/a1");
  });

  test("validation failures and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new FirebaseClient({ fetch }));
    const invalid = await server.callTool("firebase_projects_list", { pageSize: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("firebase_projects_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("addFirebase tool posts a JSON body to the project endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/add", done: false }));
    const server = createMcpServer(new FirebaseClient({ fetch }));
    const result = await server.callTool("firebase_projects_addFirebase", {
      project: "projects/demo",
      body: { locationId: "us-central" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/demo:addFirebase");
    expect(calls[0]?.body).toBe(JSON.stringify({ locationId: "us-central" }));
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new FirebaseClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
