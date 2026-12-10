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

const BASE = "https://cloudprivatecatalogproducer.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers all 19 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /v1beta1/catalogs");
    expect(keys).toContain("POST /v1beta1/catalogs");
    expect(keys).toContain("GET /v1beta1/operations");
    expect(keys).toContain("DELETE /v1beta1/{name}");
    expect(keys).toContain("GET /v1beta1/{name}");
    expect(keys).toContain("PATCH /v1beta1/{name}");
    expect(keys).toContain("POST /v1beta1/{name}:cancel");
    expect(keys).toContain("POST /v1beta1/{name}:copy");
    expect(keys).toContain("POST /v1beta1/{name}:undelete");
    expect(keys).toContain("GET /v1beta1/{parent}/associations");
    expect(keys).toContain("POST /v1beta1/{parent}/associations");
    expect(keys).toContain("GET /v1beta1/{parent}/products");
    expect(keys).toContain("POST /v1beta1/{parent}/products");
    expect(keys).toContain("GET /v1beta1/{parent}/versions");
    expect(keys).toContain("POST /v1beta1/{parent}/versions");
    expect(keys).toContain("POST /v1beta1/{product}/icons:upload");
    expect(keys).toContain("GET /v1beta1/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1beta1/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1beta1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCatalogs forwards paging and parent query params", async () => {
    const payload = { catalogs: [{ name: "catalogs/1", displayName: "Demo" }], nextPageToken: "n" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listCatalogs({ pageSize: 5, pageToken: "p", parent: "organizations/9" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1beta1/catalogs");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("p");
    expect(url.searchParams.get("parent")).toBe("organizations/9");
  });

  test("createCatalog sends a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = createClient({ fetch, accessToken: "secret-token", apiKey: "api-key" });
    const op = await client.createCatalog({ displayName: "Demo", description: "d" });
    expect(op.name).toBe("operations/1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Demo", description: "d" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("getVersion expands resource names keeping slashes", async () => {
    const version = { name: "catalogs/1/products/2/versions/3", description: "v" };
    const { fetch, calls } = mockFetch(() => json(version));
    const client = new OrchidClient({ fetch });
    const result = await client.getVersion("catalogs/1/products/2/versions/3");
    expect(result).toEqual(version);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/catalogs/1/products/2/versions/3");
  });

  test("deleteVersion sends DELETE with the force flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteVersion("catalogs/1", { force: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("patchVersion sends PATCH with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "catalogs/1/products/2/versions/3" }));
    const client = new OrchidClient({ fetch });
    await client.patchVersion("catalogs/1/products/2/versions/3", { description: "x" }, { updateMask: "description" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("description");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "x" });
  });

  test("custom-verb paths are built for cancel, copy and undelete", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation("operations/1");
    await client.copyProduct("catalogs/1/products/2", { destinationProductName: "catalogs/2/products/3" });
    await client.undeleteCatalog("catalogs/1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/operations/1:cancel");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1/catalogs/1/products/2:copy");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1beta1/catalogs/1:undelete");
  });

  test("association, product and version operations hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listAssociations("catalogs/1", { pageSize: 2 });
    await client.createAssociation("catalogs/1", { association: { resource: "projects/1" } });
    await client.listProducts("catalogs/1", { filter: "name:x" });
    await client.createProduct("catalogs/1", { assetType: "t" });
    await client.listVersions("catalogs/1/products/2");
    await client.createVersion("catalogs/1/products/2", { description: "d" });
    await client.uploadIcon("catalogs/1/products/2", { icon: "aGVsbG8=" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /v1beta1/catalogs/1/associations",
      "POST /v1beta1/catalogs/1/associations",
      "GET /v1beta1/catalogs/1/products",
      "POST /v1beta1/catalogs/1/products",
      "GET /v1beta1/catalogs/1/products/2/versions",
      "POST /v1beta1/catalogs/1/products/2/versions",
      "POST /v1beta1/catalogs/1/products/2/icons:upload",
    ]);
  });

  test("IAM policy operations map their query and body fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3 }));
    const client = new OrchidClient({ fetch });
    await client.getIamPolicy("catalogs/1", { requestedPolicyVersion: 3 });
    await client.setIamPolicy("catalogs/1", { policy: { version: 3 } });
    await client.testIamPermissions("catalogs/1", { permissions: ["a.b"] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1/catalogs/1:setIamPolicy");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ policy: { version: 3 } });
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1beta1/catalogs/1:testIamPermissions");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ permissions: ["a.b"] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCatalogs()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCatalogs()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCatalogs({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/catalogs")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(client.listCatalogs()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("catalogs_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ catalogs: [{ name: "catalogs/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "catalogs_list");
    if (!tool) {
      throw new Error("catalogs_list tool missing");
    }
    const result = await tool.handler({ pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"catalogs\":[{\"name\":\"catalogs/1\"}]}");
  });

  test("versions_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("versions_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("versions_get", { name: "catalogs/1/products/2/versions/3" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("catalogs_set_iam_policy handler posts the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("catalogs_set_iam_policy", {
      resource: "catalogs/1",
      policy: { version: 3 },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policy: { version: 3 } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
