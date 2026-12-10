import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceUsageClient,
  createClient,
  toQueryParams,
  type FetchLike,
  type Service,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const SERVICE_NAME = "projects/123/services/serviceusage.googleapis.com";
const PARENT = "projects/123";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /v1/operations",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "POST /v1/{name}:cancel",
      "POST /v1/{name}:disable",
      "POST /v1/{name}:enable",
      "GET /v1/{parent}/services",
      "POST /v1/{parent}/services:batchEnable",
      "GET /v1/{parent}/services:batchGet",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("serviceusage."))).toBe(true);
  });
});

describe("ServiceUsageClient", () => {
  test("listServices issues GET on the parent and decodes the payload", async () => {
    const service: Service = { name: SERVICE_NAME, parent: PARENT, state: "ENABLED" };
    const { fetch, calls } = mockFetch(() => json({ services: [service], nextPageToken: "next" }));
    const client = new ServiceUsageClient({ fetch });
    const result = await client.listServices(PARENT);
    expect(result.services).toEqual([service]);
    expect(result.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://serviceusage.googleapis.com/v1/${PARENT}/services`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServices forwards filter and pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.listServices(PARENT, { filter: "state:ENABLED", pageSize: 5, pageToken: "tok" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("state:ENABLED");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("listOperations maps the operations query and Google parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [{ name: "operations/1" }] }));
    const client = new ServiceUsageClient({ fetch });
    const result = await client.listOperations(
      { filter: "done=true", name: PARENT, pageSize: 2, pageToken: "p" },
      { key: "api-key", prettyPrint: true }
    );
    expect(result.operations).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("name")).toBe(PARENT);
    expect(url.searchParams.get("pageSize")).toBe("2");
    expect(url.searchParams.get("pageToken")).toBe("p");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("getService targets the resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVICE_NAME, state: "ENABLED" }));
    const client = new ServiceUsageClient({ fetch });
    const result = await client.getService(SERVICE_NAME);
    expect(result.state).toBe("ENABLED");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${SERVICE_NAME}`);
  });

  test("deleteOperation issues DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceUsageClient({ fetch });
    await client.deleteOperation("operations/abc");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://serviceusage.googleapis.com/v1/operations/abc");
    expect(calls[0]?.body).toBeNull();
  });

  test("cancelOperation, enableService and disableService post JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/xyz", done: true }));
    const client = new ServiceUsageClient({ fetch });
    await client.cancelOperation("operations/xyz");
    await client.enableService(SERVICE_NAME);
    await client.disableService(SERVICE_NAME, { disableDependentServices: true, checkIfServiceHasUsage: "SKIP" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1/operations/xyz:cancel",
      `/v1/${SERVICE_NAME}:enable`,
      `/v1/${SERVICE_NAME}:disable`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.every((call) => call.headers.get("Content-Type") === "application/json")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({});
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      disableDependentServices: true,
      checkIfServiceHasUsage: "SKIP",
    });
  });

  test("batchEnableServices posts serviceIds and batchGetServices repeats names", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/batch", done: false }));
    const client = new ServiceUsageClient({ fetch });
    await client.batchEnableServices(PARENT, { serviceIds: ["a.googleapis.com", "b.googleapis.com"] });
    await client.batchGetServices(PARENT, [`${PARENT}/services/a.googleapis.com`, `${PARENT}/services/b.googleapis.com`]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${PARENT}/services:batchEnable`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      serviceIds: ["a.googleapis.com", "b.googleapis.com"],
    });
    const batchGetUrl = new URL(calls[1]?.url ?? "");
    expect(batchGetUrl.pathname).toBe(`/v1/${PARENT}/services:batchGet`);
    expect(batchGetUrl.searchParams.getAll("names")).toEqual([
      `${PARENT}/services/a.googleapis.com`,
      `${PARENT}/services/b.googleapis.com`,
    ]);
  });

  test("toQueryParams maps every Google parameter onto its wire name", () => {
    const query = toQueryParams({
      xgafv: "2",
      accessToken: "a",
      alt: "json",
      callback: "cb",
      fields: "name",
      key: "k",
      oauthToken: "o",
      prettyPrint: false,
      quotaUser: "q",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    expect(query).toEqual({
      "$.xgafv": "2",
      access_token: "a",
      alt: "json",
      callback: "cb",
      fields: "name",
      key: "k",
      oauth_token: "o",
      prettyPrint: false,
      quotaUser: "q",
      upload_protocol: "raw",
      uploadType: "media",
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ name: SERVICE_NAME })
    );
    const client = new ServiceUsageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getService(SERVICE_NAME)).resolves.toEqual({ name: SERVICE_NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ServiceUsageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new ServiceUsageClient({ fetch, maxRetries: 3 });
    await expect(client.enableService(SERVICE_NAME)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ServiceUsageClient({ fetch, maxRetries: 0 });
    await expect(client.getService(SERVICE_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ServiceUsageClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, path traversal and empty parameters", () => {
    const client = new ServiceUsageClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: SERVICE_NAME })).toThrow("Unsupported protocol");
    const safe = new ServiceUsageClient();
    expect(() => safe.buildUrl("/v1/{name}", { name: "../../secrets" })).toThrow("Path traversal blocked");
    expect(() => safe.buildUrl("/v1/{name}", {})).toThrow("Missing path parameter");
    expect(() => safe.buildUrl("/v1/{name}", { name: "" })).toThrow("Empty path parameter");
    expect(() => safe.buildUrl("/v1/{name}", { name: "a\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("percent-encodes path parameters while preserving resource separators", () => {
    const client = new ServiceUsageClient();
    const url = client.buildUrl("/v1/{name}", { name: "projects/123/services/a b@x.com" });
    expect(url.pathname).toBe("/v1/projects/123/services/a%20b%40x.com");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
  });

  test("get_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: SERVICE_NAME, state: "ENABLED" }));
    const tools = createMcpTools(new ServiceUsageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_service");
    if (!tool) {
      throw new Error("get_service tool missing");
    }
    const result = await tool.handler({ name: SERVICE_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: SERVICE_NAME,
      state: "ENABLED",
    });
  });

  test("disable_service handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const server = createMcpServer(new ServiceUsageClient({ fetch }));
    const result = await server.callTool("disable_service", {
      name: SERVICE_NAME,
      disableDependentServices: true,
      checkIfServiceHasUsage: "CHECK",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${SERVICE_NAME}:disable`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      checkIfServiceHasUsage: "CHECK",
      disableDependentServices: true,
    });
  });

  test("batch_get_services handler repeats the names query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [] }));
    const server = createMcpServer(new ServiceUsageClient({ fetch }));
    const result = await server.callTool("batch_get_services", {
      parent: PARENT,
      names: [`${PARENT}/services/a.googleapis.com`],
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${PARENT}/services:batchGet`);
    expect(url.searchParams.getAll("names")).toEqual([`${PARENT}/services/a.googleapis.com`]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new ServiceUsageClient({ fetch }));
    const invalid = await server.callTool("enable_service", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("enable_service", { name: SERVICE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ServiceUsageClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
