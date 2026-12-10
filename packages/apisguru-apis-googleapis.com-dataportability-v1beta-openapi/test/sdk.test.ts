import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DataPortabilityApiError, DataPortabilityClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): DataPortabilityClient {
  return new DataPortabilityClient({
    baseUrl: "https://dataportability.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("DataPortabilityClient", () => {
  test("resetAuthorization posts to the authorization reset path with a bearer token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await client.resetAuthorization({});
    expect(result).toEqual({});
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://dataportability.googleapis.com/v1beta/authorization:reset");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("initiatePortabilityArchive sends the resources body and returns the job id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { archiveJobId: "job-42" }));
    const client = makeClient(fetch);
    const body = { resources: ["https://www.googleapis.com/auth/dataportability.youtube.channel"] };
    const res = await client.initiatePortabilityArchive(body);
    expect(res.archiveJobId).toBe("job-42");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://dataportability.googleapis.com/v1beta/portabilityArchive:initiate");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("getPortabilityArchiveState interpolates a multi-segment resource name", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "archiveJobs/job-42/portabilityArchiveState", state: "COMPLETE", urls: ["https://x"] })
    );
    const client = makeClient(fetch);
    const state = await client.getPortabilityArchiveState("archiveJobs/job-42/portabilityArchiveState");
    expect(state.state).toBe("COMPLETE");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://dataportability.googleapis.com/v1beta/archiveJobs/job-42/portabilityArchiveState"
    );
  });

  test("retryPortabilityArchive posts to the retry suffix and returns the new job id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { archiveJobId: "job-43" }));
    const client = makeClient(fetch);
    const res = await client.retryPortabilityArchive("archiveJobs/job-42");
    expect(res.archiveJobId).toBe("job-43");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://dataportability.googleapis.com/v1beta/archiveJobs/job-42:retry");
  });

  test("maps camelCased common query params onto the Google wire names", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { archiveJobId: "job-1" }));
    const client = makeClient(fetch);
    await client.initiatePortabilityArchive(
      { resources: [] },
      { xgafv: "2", accessToken: "abc", alt: "json", prettyPrint: false, quotaUser: "client-1" }
    );
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("abc");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("client-1");
  });

  test("tolerates an empty response body for void payloads", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.resetAuthorization()).resolves.toBeUndefined();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, { archiveJobId: "job-9" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.initiatePortabilityArchive({ resources: [] });
    expect(res.archiveJobId).toBe("job-9");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { state: "IN_PROGRESS" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const state = await client.getPortabilityArchiveState("archiveJobs/job-1");
    expect(state.state).toBe("IN_PROGRESS");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DataPortabilityApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(403, { error: { code: 403, message: "Insufficient Permission", status: "PERMISSION_DENIED" } })
    );
    const client = makeClient(fetch);
    const err = await client.initiatePortabilityArchive({ resources: [] }).catch((caught: unknown) => caught);
    expect(err instanceof DataPortabilityApiError).toBe(true);
    const apiError = err as DataPortabilityApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Insufficient Permission");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DataPortabilityClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.resetAuthorization();
    await client.resetAuthorization();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://dataportability.googleapis.com",
      "/v1beta/{name}",
      { name: "archiveJobs/job 1" },
      { fields: "state", quotaUser: undefined }
    );
    expect(url).toBe("https://dataportability.googleapis.com/v1beta/archiveJobs/job%201?fields=state");
  });

  test("rejects path traversal attempts inside a resource name", () => {
    expect(() =>
      buildUrl("https://dataportability.googleapis.com", "/v1beta/{name}", { name: "archiveJobs/../admin" })
    ).toThrow();
  });

  test("rejects traversal for single-segment parameters", () => {
    expect(() => buildUrl("https://dataportability.googleapis.com", "/v1beta/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta/authorization:reset")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://dataportability.googleapis.com", "/v1beta/{name}")).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://dataportability.googleapis.com", "/v1beta/authorization:reset", undefined, {
      callback: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("reset_authorization handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await callMcpTool("reset_authorization", {}, client);
    expect(result).toEqual({});
    expect(calls[0]?.url).toBe("https://dataportability.googleapis.com/v1beta/authorization:reset");
  });

  test("initiate_portability_archive handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { archiveJobId: "job-7" }));
    const client = makeClient(fetch);
    const body = { resources: ["scope-a", "scope-b"] };
    const result = await callMcpTool("initiate_portability_archive", { body }, client);
    expect(result).toEqual({ archiveJobId: "job-7" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("get_portability_archive_state handler interpolates the resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { state: "FAILED" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_portability_archive_state",
      { name: "archiveJobs/job-1/portabilityArchiveState" },
      client
    );
    expect(result).toEqual({ state: "FAILED" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://dataportability.googleapis.com/v1beta/archiveJobs/job-1/portabilityArchiveState"
    );
  });

  test("retry_portability_archive handler forwards query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { archiveJobId: "job-2" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "retry_portability_archive",
      { name: "archiveJobs/job-1", query: { quotaUser: "client-2" } },
      client
    );
    expect(result).toEqual({ archiveJobId: "job-2" });
    expect(new URL(String(calls[0]?.url)).searchParams.get("quotaUser")).toBe("client-2");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_portability_archive_state");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "archiveJobs/job-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "archiveJobs/job-1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ name: "archiveJobs/job-1", query: { alt: "xml" } }).success).toBe(false);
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-dataportability-v1beta-openapi", "test"))
    ).toBe(true);
  });
});
