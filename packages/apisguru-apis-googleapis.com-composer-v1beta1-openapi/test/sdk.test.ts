import { describe, expect, test } from "bun:test";
import { ComposerClient, ComposerApiError, ENDPOINTS, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records calls and replays scripted responses. */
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
): ComposerClient {
  return new ComposerClient({
    baseUrl: "https://composer.test",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("ComposerClient", () => {
  test("listEnvironments issues an authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { environments: [{ name: "projects/p/locations/l/environments/e" }] }));
    const client = makeClient(fetch);
    const result = await client.listEnvironments("projects/p/locations/l", { pageSize: 10, pageToken: "next" });
    expect(result).toEqual({ environments: [{ name: "projects/p/locations/l/environments/e" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://composer.test/v1beta1/projects%2Fp%2Flocations%2Fl/environments?pageSize=10&pageToken=next"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createEnvironment posts a JSON body to the parent collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createEnvironment("projects/p/locations/l", { config: { nodeCount: 3 } });
    expect(op).toEqual({ name: "projects/p/operations/op-1", done: false });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://composer.test/v1beta1/projects%2Fp%2Flocations%2Fl/environments");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ config: { nodeCount: 3 } });
  });

  test("patchEnvironment sends PATCH with the updateMask query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/operations/op-2" }));
    const client = makeClient(fetch);
    const name = "projects/p/locations/l/environments/e";
    await client.patchEnvironment(name, { labels: { team: "data" } }, { updateMask: "labels.team" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`https://composer.test/v1beta1/${encodeURIComponent(name)}?updateMask=labels.team`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ labels: { team: "data" } });
  });

  test("custom-method endpoints keep the colon suffix in the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { isFailoverReplicaAvailable: true }));
    const client = makeClient(fetch);
    const environment = "projects/p/locations/l/environments/e";
    const props = await client.fetchDatabaseProperties(environment);
    expect(props).toEqual({ isFailoverReplicaAvailable: true });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://composer.test/v1beta1/${encodeURIComponent(environment)}:fetchDatabaseProperties`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listOperations("projects/p/locations/l");
    expect(result).toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ComposerApiError with status and parsed error body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Environment not found", status: "NOT_FOUND" } }, { "Retry-After": "0" })
    );
    const client = makeClient(fetch);
    const err: unknown = await client.getOperation("projects/p/operations/missing").catch((e: unknown) => e);
    expect(err instanceof ComposerApiError).toBe(true);
    const apiError = err as ComposerApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Environment not found");
  });

  test("deleteOperation accepts an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteOperation("projects/p/operations/op-1")).resolves.toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://composer.test/v1beta1/projects%2Fp%2Foperations%2Fop-1");
  });

  test("callOperation rejects unknown operation ids", () => {
    const client = makeClient(mockTransport(() => jsonResponse(200, {})).fetch);
    expect(() => client.callOperation("not_an_operation")).toThrow("Unknown operation");
  });

  test("sends the configured API key as a query parameter when no token is set", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { imageVersions: [] }));
    const client = new ComposerClient({ baseUrl: "https://composer.test", apiKey: "k-123", fetch, maxRetries: 0 });
    await client.listImageVersions("projects/p/locations/l");
    expect(calls[0]?.url).toBe("https://composer.test/v1beta1/projects%2Fp%2Flocations%2Fl/imageVersions?key=k-123");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://composer.test", "/v1beta1/{name}/operations", { name: "projects/p" }, {
      pageSize: 5,
      filter: undefined,
    });
    expect(url).toBe("https://composer.test/v1beta1/projects%2Fp/operations?pageSize=5");
  });

  test("rejects traversal segments and non-http protocols", () => {
    expect(() => buildUrl("https://composer.test", "/v1beta1/{name}", { name: "../../admin" })).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/projects")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://composer.test", "/v1beta1/{parent}/environments", {})).toThrow(
      "Missing required path parameter: parent"
    );
  });

  test("keeps CR and LF out of the resolved URL", () => {
    const url = buildUrl("https://composer.test", "/v1beta1/projects", undefined, { filter: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS).toHaveLength(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("getOperation handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/operations/op-1", done: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "composer.projects.locations.operations.get",
      { name: "projects/p/operations/op-1" },
      client
    );
    expect(result).toEqual({ name: "projects/p/operations/op-1", done: true });
    expect(calls[0]?.url).toBe("https://composer.test/v1beta1/projects%2Fp%2Foperations%2Fop-1");
  });

  test("createUserWorkloadsSecret handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "projects/p/locations/l/environments/e/userWorkloadsSecrets/s" })
    );
    const client = makeClient(fetch);
    const tool = "composer.projects.locations.environments.userWorkloadsSecrets.create";
    const result = await callMcpTool(
      tool,
      { parent: "projects/p/locations/l/environments/e", body: { data: { token: "abc" } } },
      client
    );
    expect(result).toEqual({ name: "projects/p/locations/l/environments/e/userWorkloadsSecrets/s" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ data: { token: "abc" } });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("composer.projects.locations.environments.list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/p", unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/p", pageSize: 5 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const client = makeClient(mockTransport(() => jsonResponse(200, {})).fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
