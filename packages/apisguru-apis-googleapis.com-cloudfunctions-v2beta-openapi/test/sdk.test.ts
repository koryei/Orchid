import { describe, expect, it } from "bun:test";
import {
  ApiError,
  CloudFunctionsClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  standardQuerySchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const BASE = "https://cloudfunctions.example.test";
const FUNCTION_NAME = "projects/p/locations/us-central1/functions/fn";

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v2beta/{name}",
      "GET /v2beta/{name}",
      "PATCH /v2beta/{name}",
      "GET /v2beta/{name}/locations",
      "GET /v2beta/{name}/operations",
      "POST /v2beta/{name}:abortFunctionUpgrade",
      "POST /v2beta/{name}:commitFunctionUpgrade",
      "POST /v2beta/{name}:generateDownloadUrl",
      "POST /v2beta/{name}:redirectFunctionUpgradeTraffic",
      "POST /v2beta/{name}:rollbackFunctionUpgradeTraffic",
      "POST /v2beta/{name}:setupFunctionUpgradeConfig",
      "GET /v2beta/{parent}/functions",
      "POST /v2beta/{parent}/functions",
      "POST /v2beta/{parent}/functions:generateUploadUrl",
      "GET /v2beta/{parent}/runtimes",
      "GET /v2beta/{resource}:getIamPolicy",
      "POST /v2beta/{resource}:setIamPolicy",
      "POST /v2beta/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("CloudFunctionsClient", () => {
  it("lists functions with paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ functions: [{ name: FUNCTION_NAME }], nextPageToken: "next" }),
    );
    const client = createClient({ baseUrl: BASE, token: "oauth-token", fetch });

    const page = await client.listFunctions("projects/p/locations/us-central1", {
      query: { pageSize: 20, pageToken: "tok", filter: "state:ACTIVE" },
    });

    expect(page.functions?.[0]?.name).toBe(FUNCTION_NAME);
    expect(page.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v2beta/projects/p/locations/us-central1/functions");
    expect(url.searchParams.get("pageSize")).toBe("20");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("filter")).toBe("state:ACTIVE");
    expect(call?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  it("creates a function by POSTing the body and functionId", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "operations/op-1", done: false }));
    const client = createClient({ baseUrl: BASE, fetch });

    const op = await client.createFunction(
      "projects/p/locations/us-central1",
      { name: FUNCTION_NAME, environment: "GEN_2" },
      { query: { functionId: "fn" } },
    );

    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `${BASE}/v2beta/projects/p/locations/us-central1/functions?functionId=fn`,
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: FUNCTION_NAME,
      environment: "GEN_2",
    });
  });

  it("encodes path segments and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "operations/op-2" }));
    const client = createClient({ baseUrl: BASE, fetch });

    await client.deleteFunction(FUNCTION_NAME);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v2beta/projects/p/locations/us-central1/functions/fn`);

    const error = await client.deleteFunction("projects/../../etc").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(1);
  });

  it("retries 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { message: "unavailable" } }), { status: 503 })
        : jsonResponse({ locations: [{ locationId: "us-central1" }] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const res = await client.listLocations("projects/p");

    expect(res.locations?.[0]?.locationId).toBe("us-central1");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(`${BASE}/v2beta/projects/p/locations`);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ name: "operations/op-3", done: true }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const op = await client.getOperation("operations/op-3");

    expect(op.done).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 403, message: "permission denied" } }), {
        status: 403,
      }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const error = await client.getIamPolicy(FUNCTION_NAME).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe("permission denied");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new CloudFunctionsClient({
      baseUrl: BASE,
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listRuntimes("projects/p/locations/us-central1").catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://cloudfunctions.example.test" });

    const error = await client.getOperation("operations/op-1").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("keeps the URL origin when a path parameter tries to escape (SSRF guard)", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const error = await client.getOperation("//evil.example.test").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ operations: [], nextPageToken: "" }));
    const client = createClient({ baseUrl: BASE, fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("list_operations", {
      name: "projects/p/locations/us-central1",
      query: { pageSize: 5 },
    });

    expect(result).toEqual({ operations: [], nextPageToken: "" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      `${BASE}/v2beta/projects/p/locations/us-central1/operations?pageSize=5`,
    );
  });

  it("passes request bodies through the IAM tool handlers", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ permissions: ["cloudfunctions.functions.get"] }));
    const client = createClient({ baseUrl: BASE, fetch });

    const result = await callTool(client, "test_iam_permissions", {
      resource: FUNCTION_NAME,
      body: { permissions: ["cloudfunctions.functions.get"] },
    });

    expect(result).toEqual({ permissions: ["cloudfunctions.functions.get"] });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      permissions: ["cloudfunctions.functions.get"],
    });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const error = await callTool(client, "list_locations", { name: "" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);

    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates the shared Google query parameters strictly", () => {
    expect(standardQuerySchema.safeParse({ prettyPrint: true, alt: "json" }).success).toBe(true);
    expect(standardQuerySchema.safeParse({ alt: "xml" }).success).toBe(false);
    expect(standardQuerySchema.safeParse({ unknownParam: "x" }).success).toBe(false);
  });
});
