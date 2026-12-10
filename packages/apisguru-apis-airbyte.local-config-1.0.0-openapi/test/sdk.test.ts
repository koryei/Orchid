import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { AirbyteApiError, AirbyteClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AirbyteClient {
  return new AirbyteClient({
    baseUrl: "http://localhost:8000/api",
    username: "airbyte",
    password: "password",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("AirbyteClient", () => {
  test("getHealthCheck issues an unauthenticated-style GET on /v1/health", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { available: true }));
    const client = makeClient(fetch);
    const health = await client.getHealthCheck();
    expect(health).toEqual({ available: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://localhost:8000/api/v1/health");
  });

  test("listWorkspaces posts to /v1/workspaces/list and returns the workspace list", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { workspaces: [{ workspaceId: "ws-1", name: "Default", slug: "default" }] })
    );
    const client = makeClient(fetch);
    const result = await client.listWorkspaces();
    expect(result.workspaces).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://localhost:8000/api/v1/workspaces/list");
  });

  test("createConnection sends a JSON body with the configured basic auth header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { connectionId: "conn-1", name: "sync" }));
    const client = makeClient(fetch);
    const connection = await client.createConnection({ sourceId: "s-1", destinationId: "d-1", status: "active" });
    expect(connection.connectionId).toBe("conn-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("airbyte:password")}`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      sourceId: "s-1",
      destinationId: "d-1",
      status: "active",
    });
  });

  test("deleteWorkspace accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteWorkspace({ workspaceId: "ws-1" })).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("http://localhost:8000/api/v1/workspaces/delete");
  });

  test("getLogs returns the raw text body", async () => {
    const { fetch } = mockTransport(() => new Response("line one\nline two", { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.getLogs({ logType: "server" })).resolves.toBe("line one\nline two");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { available: true })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const health = await client.getHealthCheck();
    expect(health.available).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { workspaces: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listWorkspaces();
    expect(result.workspaces).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AirbyteApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Workspace not found" }));
    const client = makeClient(fetch);
    const err = await client.getWorkspace({ workspaceId: "missing" }).catch((caught: unknown) => caught);
    expect(err instanceof AirbyteApiError).toBe(true);
    const apiError = err as AirbyteApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Workspace not found");
  });
});

describe("buildUrl", () => {
  test("joins the base path with the API path", () => {
    expect(buildUrl("http://localhost:8000/api", "/v1/health")).toBe("http://localhost:8000/api/v1/health");
  });

  test("normalises trailing slashes on the base URL", () => {
    expect(buildUrl("http://airbyte.local/", "/v1/openapi")).toBe("http://airbyte.local/v1/openapi");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/health")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl("http://localhost:8000/api", "v1/health")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_health_check handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { available: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_health_check", {}, client);
    expect(result).toEqual({ available: true });
    expect(calls[0]?.url).toBe("http://localhost:8000/api/v1/health");
  });

  test("get_workspace handler forwards the validated workspace id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { workspaceId: "ws-1", name: "Default" }));
    const client = makeClient(fetch);
    const workspaceId = "3f0a6b0e-4a1b-4d6c-9f0e-7c5b2d1a8e44";
    const result = await callMcpTool("get_workspace", { workspaceId }, client);
    expect(result).toEqual({ workspaceId: "ws-1", name: "Default" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ workspaceId });
  });

  test("cancel_job handler forwards the numeric job id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { job: { id: 42 }, attempts: [] }));
    const client = makeClient(fetch);
    const result = (await callMcpTool("cancel_job", { id: 42 }, client)) as { job: { id: number } };
    expect(result.job.id).toBe(42);
    expect(calls[0]?.url).toBe("http://localhost:8000/api/v1/jobs/cancel");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_workspace");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ workspaceId: "not-a-uuid" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ workspaceId: "3f0a6b0e-4a1b-4d6c-9f0e-7c5b2d1a8e44", extra: 1 }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ workspaceId: "3f0a6b0e-4a1b-4d6c-9f0e-7c5b2d1a8e44" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-airbyte.local-config-1.0.0-openapi", "test"))).toBe(true);
  });
});
