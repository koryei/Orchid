import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KmsInventoryClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const KEY = "projects/demo/locations/us/keyRings/ring/cryptoKeys/key";

const summaryFixture = {
  name: `${KEY}/protectedResourcesSummary`,
  projectCount: 3,
  resourceCount: "17",
  cloudProducts: { compute: "10", storage: "7" },
  locations: { "us-central1": "12", global: "5" },
  resourceTypes: { "compute.googleapis.com/Disk": "10", "storage.googleapis.com/Bucket": "7" },
};

const cryptoKeysFixture = {
  cryptoKeys: [
    {
      name: KEY,
      purpose: "ENCRYPT_DECRYPT",
      createTime: "2024-01-01T00:00:00Z",
      labels: { team: "platform" },
      primary: { name: `${KEY}/cryptoKeyVersions/1`, state: "ENABLED", protectionLevel: "HSM" },
      versionTemplate: { algorithm: "GOOGLE_SYMMETRIC_ENCRYPTION", protectionLevel: "HSM" },
    },
  ],
  nextPageToken: "next-1",
};

const protectedResourcesFixture = {
  protectedResources: [
    {
      name: "//compute.googleapis.com/projects/demo/zones/us-central1-a/instances/vm1",
      project: "projects/123",
      projectId: "demo",
      cloudProduct: "compute",
      resourceType: "compute.googleapis.com/Instance",
      cryptoKeyVersion: `${KEY}/cryptoKeyVersions/1`,
      cryptoKeyVersions: [`${KEY}/cryptoKeyVersions/1`],
      location: "us-central1-a",
      createTime: "2024-02-02T00:00:00Z",
      labels: { env: "prod" },
    },
  ],
  nextPageToken: "page-2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with its operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/{name}/protectedResourcesSummary",
      "GET /v1/{parent}/cryptoKeys",
      "GET /v1/{scope}/protectedResources:search",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "kmsinventory.projects.locations.keyRings.cryptoKeys.getProtectedResourcesSummary",
      "kmsinventory.projects.cryptoKeys.list",
      "kmsinventory.organizations.protectedResources.search",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
  });
});

describe("KmsInventoryClient", () => {
  test("getProtectedResourcesSummary targets the default server and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(summaryFixture));
    const client = new KmsInventoryClient({ fetch, accessToken: "tok-123", apiKey: "key-abc" });
    const summary = await client.getProtectedResourcesSummary({ name: KEY });
    expect(summary.resourceCount).toBe("17");
    expect(summary.projectCount).toBe(3);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://kmsinventory.googleapis.com/v1/${KEY}/protectedResourcesSummary`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("key-abc");
  });

  test("listCryptoKeys encodes parent and pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(cryptoKeysFixture));
    const client = createClient({ fetch });
    const page = await client.listCryptoKeys({ parent: "projects/demo", pageSize: 25, pageToken: "tok" });
    expect(page.cryptoKeys?.[0]?.purpose).toBe("ENCRYPT_DECRYPT");
    expect(page.cryptoKeys?.[0]?.primary?.protectionLevel).toBe("HSM");
    expect(page.nextPageToken).toBe("next-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://kmsinventory.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/cryptoKeys");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("searchProtectedResources repeats array query values and honours common query fields", async () => {
    const { fetch, calls } = mockFetch(() => json(protectedResourcesFixture));
    const client = new KmsInventoryClient({ fetch, baseUrl: "https://proxy.test/kms/" });
    const result = await client.searchProtectedResources({
      scope: "organizations/123",
      cryptoKey: KEY,
      pageSize: 10,
      resourceTypes: ["compute.googleapis.com.*", ".*Image"],
      alt: "json",
      prettyPrint: true,
      quotaUser: "worker-1",
    });
    expect(result.protectedResources?.[0]?.resourceType).toBe("compute.googleapis.com/Instance");
    expect(result.nextPageToken).toBe("page-2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.test");
    expect(url.pathname).toBe("/kms/v1/organizations/123/protectedResources:search");
    expect(url.searchParams.getAll("resourceTypes")).toEqual([
      "compute.googleapis.com.*",
      ".*Image",
    ]);
    expect(url.searchParams.get("cryptoKey")).toBe(KEY);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
  });

  test("rejects path traversal, empty segments and missing parameters", async () => {
    const client = new KmsInventoryClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listCryptoKeys({ parent: "projects/../../secret" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listCryptoKeys({ parent: "projects//demo" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.searchProtectedResources({ scope: "organizations/1?alt=json" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.searchProtectedResources({ scope: "organizations\\1" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1/{parent}/cryptoKeys", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and cross-origin base paths", () => {
    expect(() => new KmsInventoryClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new KmsInventoryClient({ baseUrl: "https://kmsinventory.googleapis.com/" });
    expect(client.buildUrl("/v1/{parent}/cryptoKeys", { parent: "projects/demo" }).toString()).toBe(
      "https://kmsinventory.googleapis.com/v1/projects/demo/cryptoKeys"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate" } }, 429, { "Retry-After": "0" }) : json(cryptoKeysFixture)
    );
    const client = new KmsInventoryClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.listCryptoKeys({ parent: "projects/demo" });
    expect(page.nextPageToken).toBe("next-1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new KmsInventoryClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProtectedResourcesSummary({ name: KEY }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission" } }, 403));
    const client = new KmsInventoryClient({ fetch, maxRetries: 3 });
    await expect(client.listCryptoKeys({ parent: "projects/demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KmsInventoryClient({ fetch, maxRetries: 0 });
    await expect(client.listCryptoKeys({ parent: "projects/demo" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new KmsInventoryClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listCryptoKeys({ parent: "projects/demo" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("forwards a caller abort signal to the in-flight request", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KmsInventoryClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listCryptoKeys({ parent: "projects/demo" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_crypto_keys handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(cryptoKeysFixture));
    const tools = createMcpTools(new KmsInventoryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_crypto_keys");
    if (!tool) {
      throw new Error("list_crypto_keys tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").nextPageToken).toBe("next-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("get_protected_resources_summary handler returns the summary payload", async () => {
    const { fetch } = mockFetch(() => json(summaryFixture));
    const tool = createMcpTools(new KmsInventoryClient({ fetch })).find(
      (entry) => entry.name === "get_protected_resources_summary"
    );
    if (!tool) {
      throw new Error("get_protected_resources_summary tool missing");
    }
    const result = await tool.handler({ name: KEY });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").resourceCount).toBe("17");
  });

  test("search_protected_resources validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new KmsInventoryClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search_protected_resources", { scope: "organizations/123" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("search_protected_resources", {
      scope: "organizations/../123",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("search_protected_resources", {
      scope: "organizations/123",
      cryptoKey: KEY,
      resourceTypes: ["compute.googleapis.com.*"],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new KmsInventoryClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-kmsinventory-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
