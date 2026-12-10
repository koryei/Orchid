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

const PROJECT = "projects/my-project";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /v1/applicationDetailService/getApkDetails",
      "POST /v1/projects/{projectId}/testMatrices",
      "GET /v1/projects/{projectId}/testMatrices/{testMatrixId}",
      "POST /v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel",
      "GET /v1/testEnvironmentCatalog/{environmentType}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:cancel",
      "GET /v1/{parent}/deviceSessions",
      "POST /v1/{parent}/deviceSessions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("testing."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTestMatrix expands path parameters and decodes JSON", async () => {
    const matrix = { testMatrixId: "matrix-1", state: "RUNNING" };
    const { fetch, calls } = mockFetch(() => json(matrix));
    const client = new OrchidClient({ fetch });
    const result = await client.getTestMatrix("my-project", "matrix-1");
    expect(result).toEqual(matrix);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://testing.googleapis.com/v1/projects/my-project/testMatrices/matrix-1"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createTestMatrix posts the body and forwards requestId", async () => {
    const { fetch, calls } = mockFetch(() => json({ testMatrixId: "created" }));
    const client = createClient({ fetch, token: "secret-token" });
    const body = { environmentMatrix: { androidDeviceList: { androidDevices: [] } } };
    const result = await client.createTestMatrix("my-project", { requestId: "req-1", body });
    expect(result.testMatrixId).toBe("created");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/my-project/testMatrices");
    expect(url.searchParams.get("requestId")).toBe("req-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("getApkDetails sends the GCS path query and FileReference body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ apkDetail: { apkManifest: { packageName: "com.example" } } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getApkDetails({
      gcsPath: "gs://bucket/app.apk",
      body: { gcsPath: "gs://bucket/app.apk" },
      query: { quotaUser: "quota-1" },
    });
    expect(result.apkDetail?.apkManifest?.packageName).toBe("com.example");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/applicationDetailService/getApkDetails");
    expect(url.searchParams.get("bundleLocation.gcsPath")).toBe("gs://bucket/app.apk");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(calls[0]?.body).toBe('{"gcsPath":"gs://bucket/app.apk"}');
  });

  test("nested device session names are preserved as path segments", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: `${PROJECT}/deviceSessions/s1`, state: "ACTIVE" })
    );
    const client = new OrchidClient({ fetch });
    const session = await client.getDeviceSession(`${PROJECT}/deviceSessions/s1`);
    expect(session.state).toBe("ACTIVE");
    expect(calls[0]?.url).toBe(
      "https://testing.googleapis.com/v1/projects/my-project/deviceSessions/s1"
    );
  });

  test("listDeviceSessions forwards filter, pageSize and pageToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ deviceSessions: [], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    const page = await client.listDeviceSessions(PROJECT, {
      filter: "session_state=ACTIVE",
      pageSize: 5,
      pageToken: "cursor",
    });
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/my-project/deviceSessions");
    expect(url.searchParams.get("filter")).toBe("session_state=ACTIVE");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
  });

  test("updateDeviceSession patches with updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PROJECT}/deviceSessions/s1` }));
    const client = new OrchidClient({ fetch });
    await client.updateDeviceSession(`${PROJECT}/deviceSessions/s1`, {
      updateMask: "ttl",
      body: { ttl: "600s" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("ttl");
    expect(calls[0]?.body).toBe('{"ttl":"600s"}');
  });

  test("cancelDeviceSession and cancelTestMatrix hit the colon-suffixed paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ testState: "CANCELLED" }));
    const client = new OrchidClient({ fetch });
    await client.cancelDeviceSession(`${PROJECT}/deviceSessions/s1`, {});
    await client.cancelTestMatrix("my-project", "matrix-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/projects/my-project/deviceSessions/s1:cancel"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v1/projects/my-project/testMatrices/matrix-1:cancel"
    );
  });

  test("getTestEnvironmentCatalog encodes the environment type and forwards projectId", async () => {
    const { fetch, calls } = mockFetch(() => json({ androidDeviceCatalog: { models: [] } }));
    const client = new OrchidClient({ fetch });
    const catalog = await client.getTestEnvironmentCatalog("ANDROID", { projectId: "my-project" });
    expect(catalog.androidDeviceCatalog).toEqual({ models: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/testEnvironmentCatalog/ANDROID");
    expect(url.searchParams.get("projectId")).toBe("my-project");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "slow down" }, 429, { "Retry-After": "0" })
        : json({ testState: "RUNNING" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelTestMatrix("p", "m")).resolves.toEqual({ testState: "RUNNING" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTestMatrix("p", "m").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDeviceSession("projects/p/deviceSessions/s")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTestMatrix("p", "m")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTestMatrix("p", "m", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/projects")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.getDeviceSession("projects/../../secrets")).rejects.toThrow(
      "Invalid path traversal"
    );
    await expect(client.getDeviceSession("")).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getTestMatrix("p", "m")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("device session list handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ deviceSessions: [{ name: "s1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_device_sessions_list");
    if (!tool) {
      throw new Error("projects_device_sessions_list tool missing");
    }
    const result = await tool.handler({ parent: PROJECT, pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deviceSessions":[{"name":"s1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("environment catalog handler validates the enum and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("test_environment_catalog_get", {
      environmentType: "WINDOWS",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("test_environment_catalog_get", {
      environmentType: "IOS",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("matrix create handler forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ testMatrixId: "m-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_test_matrices_create", {
      projectId: "my-project",
      requestId: "req-9",
      body: { failFast: true },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"testMatrixId":"m-1"}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("requestId")).toBe("req-9");
    expect(calls[0]?.body).toBe('{"failFast":true}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
