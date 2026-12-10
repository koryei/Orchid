import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RunClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://run.googleapis.com";
const SERVICE = "projects/demo/locations/us-central1/services/api";

describe("endpoint manifest", () => {
  test("covers every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(39);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(39);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("run.projects.locations.services.get")).toEqual({
      method: "GET",
      path: "/v1/{name}",
      operationId: "run.projects.locations.services.get",
    });
    expect(byId.get("run.namespaces.executions.cancel")?.method).toBe("POST");
    expect(byId.get("run.namespaces.executions.cancel")?.path).toBe("/apis/run.googleapis.com/v1/{name}:cancel");
    expect(byId.get("run.projects.locations.services.testIamPermissions")?.path).toBe(
      "/v1/{resource}:testIamPermissions"
    );
    expect(byId.get("run.namespaces.jobs.replaceJob")?.method).toBe("PUT");
  });
});

describe("RunClient", () => {
  test("getService calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "api", uri: "https://api.example" }));
    const client = new RunClient({ fetch });
    const service = await client.getService(SERVICE);
    expect(service).toEqual({ name: "api", uri: "https://api.example" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${SERVICE}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.call("run.projects.locations.services.list", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { pageSize: 10, pageToken: "next token", showDeleted: true, skip: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/us-central1/services");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next token");
    expect(url.searchParams.get("showDeleted")).toBe("true");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "Service" }));
    const client = new RunClient({ fetch, accessToken: "test-token" });
    await client.call("run.projects.locations.services.create", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { dryRun: "all" },
      body: { metadata: { name: "api" }, spec: {} },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ metadata: { name: "api" }, spec: {} });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("dryRun")).toBe("all");
  });

  test("typed IAM helpers build the correct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ bindings: [] }));
    const client = new RunClient({ fetch });
    await client.getIamPolicy(SERVICE, { query: { "options.requestedPolicyVersion": 3 } });
    await client.setIamPolicy(SERVICE, { policy: { version: 3 } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${SERVICE}:getIamPolicy`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${SERVICE}:setIamPolicy`);
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new RunClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("run.projects.locations.services.get", { path: { name: "../secret" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(
      client.call("run.projects.locations.services.get", { path: { name: "projects/../../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("run.projects.locations.services.get", { path: { name: "projects\\demo" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("run.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v1/{name}", { name: "" })).toThrow("Empty path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new RunClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/projects")).toThrow(
      "Unsupported protocol"
    );
    expect(new RunClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/projects").toString()).toBe(
      "https://example.test/api/v1/projects"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new RunClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getService(SERVICE)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new RunClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new RunClient({ fetch, maxRetries: 3 });
    await expect(client.getService(SERVICE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RunClient({ fetch, maxRetries: 0 });
    await expect(client.getService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new RunClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getService(SERVICE)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(new RunClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getService(SERVICE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RunClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getService(SERVICE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/demo" } }).success).toBe(true);
    }
    expect(toolNameFor("run.projects.locations.services.getIamPolicy")).toBe(
      "projects_locations_services_get_iam_policy"
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "Service", uri: "https://api.example" }));
    const tools = createMcpTools(new RunClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "run.projects.locations.services.get");
    if (!tool) {
      throw new Error("services get tool missing");
    }
    const result = await tool.handler({ path: { name: SERVICE } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"kind\":\"Service\",\"uri\":\"https://api.example\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${SERVICE}`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new RunClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("run.projects.locations.services.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: SERVICE } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new RunClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-run-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
