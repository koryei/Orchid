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

const FUNCTION_NAME = "projects/p1/locations/us-central1/functions/fn1";
const LOCATION_PARENT = "projects/p1/locations/us-central1";

describe("SDK endpoint manifest", () => {
  test("covers all 13 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/operations",
      "POST /v1/{location}/functions",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/locations",
      "POST /v1/{name}:call",
      "POST /v1/{name}:generateDownloadUrl",
      "GET /v1/{parent}/functions",
      "POST /v1/{parent}/functions:generateUploadUrl",
      "GET /v1/{resource}:getIamPolicy",
      "POST /v1/{resource}:setIamPolicy",
      "POST /v1/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("cloudfunctions."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations forwards filter and paging parameters", async () => {
    const payload = { operations: [{ name: "operations/op1", done: true }], nextPageToken: "tok" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations({ filter: "done=true", pageSize: 5, pageToken: "t0" });
    expect(result.operations?.[0]?.name).toBe("operations/op1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudfunctions.googleapis.com");
    expect(url.pathname).toBe("/v1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createFunction posts the CloudFunction body to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create-1" }));
    const client = createClient({ fetch });
    const op = await client.createFunction(
      LOCATION_PARENT,
      { name: FUNCTION_NAME, runtime: "nodejs20" },
      { prettyPrint: true }
    );
    expect(op.name).toBe("operations/create-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${LOCATION_PARENT}/functions`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: FUNCTION_NAME, runtime: "nodejs20" });
  });

  test("getFunction and deleteFunction share the /v1/{name} path with distinct verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json({ name: "operations/delete-1" }) : json({ name: FUNCTION_NAME })
    );
    const client = new OrchidClient({ fetch });
    const fn = await client.getFunction(FUNCTION_NAME, { versionId: "3" });
    expect(fn.name).toBe(FUNCTION_NAME);
    const deleted = await client.deleteFunction(FUNCTION_NAME);
    expect(deleted.name).toBe("operations/delete-1");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("versionId")).toBe("3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${FUNCTION_NAME}`);
  });

  test("patchFunction sends updateMask and merges common query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/patch-1" }));
    const client = new OrchidClient({ fetch });
    await client.patchFunction(
      FUNCTION_NAME,
      { description: "updated" },
      { updateMask: "description", xgafv: "2", quotaUser: "q1" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("description");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("quotaUser")).toBe("q1");
  });

  test("listLocations and listFunctions hit their collection endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/locations")
        ? json({ locations: [{ locationId: "us-central1" }] })
        : json({ functions: [{ name: FUNCTION_NAME }], unreachable: [] })
    );
    const client = new OrchidClient({ fetch });
    const locations = await client.listLocations("projects/p1", { filter: "displayName=tokyo" });
    expect(locations.locations?.[0]?.locationId).toBe("us-central1");
    const functions = await client.listFunctions(LOCATION_PARENT, { pageSize: 10 });
    expect(functions.functions?.[0]?.name).toBe(FUNCTION_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/locations");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${LOCATION_PARENT}/functions`);
  });

  test("callFunction and generateDownloadUrl post to verb-suffixed paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":call")
        ? json({ executionId: "exec-1", result: "ok" })
        : json({ downloadUrl: "https://storage.example/signed" })
    );
    const client = new OrchidClient({ fetch });
    const called = await client.callFunction(FUNCTION_NAME, { data: "hello" });
    expect(called.executionId).toBe("exec-1");
    const download = await client.generateDownloadUrl(FUNCTION_NAME, { versionId: "2" });
    expect(download.downloadUrl).toBe("https://storage.example/signed");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${FUNCTION_NAME}:call`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${FUNCTION_NAME}:generateDownloadUrl`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ data: "hello" });
  });

  test("generateUploadUrl posts to the parent collection path", async () => {
    const { fetch, calls } = mockFetch(() => json({ uploadUrl: "https://storage.example/upload" }));
    const client = new OrchidClient({ fetch });
    const result = await client.generateUploadUrl(LOCATION_PARENT, { kmsKeyName: "kms/key" });
    expect(result.uploadUrl).toBe("https://storage.example/upload");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${LOCATION_PARENT}/functions:generateUploadUrl`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("IAM helpers cover get, set and test with dotted query names", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":getIamPolicy")) return json({ version: 3, etag: "abc" });
      if (url.pathname.endsWith(":setIamPolicy")) return json({ version: 3, etag: "def" });
      return json({ permissions: ["cloudfunctions.functions.get"] });
    });
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy(FUNCTION_NAME, { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    const updated = await client.setIamPolicy(FUNCTION_NAME, {
      policy: { version: 3, etag: "abc", bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] },
    });
    expect(updated.etag).toBe("def");
    const tested = await client.testIamPermissions(FUNCTION_NAME, {
      permissions: ["cloudfunctions.functions.get"],
    });
    expect(tested.permissions).toEqual(["cloudfunctions.functions.get"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/v1/${FUNCTION_NAME}:testIamPermissions`);
  });

  test("omits undefined, null and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new OrchidClient({ fetch });
    await client.listOperations({ filter: "", name: undefined, pageSize: undefined });
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403, message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getFunction(FUNCTION_NAME)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols, missing path params and traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/operations")).toThrow("Unsupported protocol");
    const https = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => https.buildUrl("/v1/{name}")).toThrow("Missing path parameter: name");
    expect(() => https.buildUrl("/v1/{name}", { name: "projects/../secrets" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(https.buildUrl("/v1/{name}", { name: FUNCTION_NAME }).pathname).toBe(`/v1/${FUNCTION_NAME}`);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ operations: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const callTool = MCP_TOOLS.find((tool) => tool.name === "functions_call");
    expect(callTool?.inputSchema.safeParse({}).success).toBe(false);
    const operations = MCP_TOOLS.find((tool) => tool.name === "operations_list");
    expect(operations?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ operations: [{ name: "operations/op1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ pageSize: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"operations":[{"name":"operations/op1"}]}');
  });

  test("functions_get handler forwards the resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: FUNCTION_NAME, runtime: "nodejs20" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("functions_get", { name: FUNCTION_NAME });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${FUNCTION_NAME}`);
  });

  test("functions_create handler validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("functions_create", { location: 7 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("functions_create", {
      location: LOCATION_PARENT,
      functionBody: { name: FUNCTION_NAME, availableMemoryMb: 256 },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: FUNCTION_NAME, availableMemoryMb: 256 });
  });

  test("functions_call handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("functions_call", { name: FUNCTION_NAME, data: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("functions_test_iam_permissions requires at least one permission", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["cloudfunctions.functions.get"] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("functions_test_iam_permissions", {
      resource: FUNCTION_NAME,
      permissions: [],
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("functions_test_iam_permissions", {
      resource: FUNCTION_NAME,
      permissions: ["cloudfunctions.functions.get"],
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      permissions: ["cloudfunctions.functions.get"],
    });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toBe("apisguru-apis-googleapis.com-cloudfunctions-v1-openapi");
  });
});
