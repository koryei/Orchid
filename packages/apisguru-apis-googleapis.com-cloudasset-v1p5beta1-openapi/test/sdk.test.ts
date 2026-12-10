import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudAssetClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListAssetsResponse,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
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

const SAMPLE_PAGE: ListAssetsResponse = {
  assets: [
    {
      name: "//compute.googleapis.com/projects/demo/zones/us-central1-a/instances/vm-1",
      assetType: "compute.googleapis.com/Instance",
      ancestors: ["projects/123456789", "folders/5432", "organizations/1234"],
      resource: {
        version: "v1",
        discoveryName: "Instance",
        location: "us-central1-a",
        parent: "//cloudresourcemanager.googleapis.com/projects/demo",
      },
      iamPolicy: { version: 3, etag: "BwWWja0YfJA=", bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    },
  ],
  nextPageToken: "token-2",
  readTime: "2024-05-01T10:00:00Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1p5beta1/{parent}/assets",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("cloudasset.assets.list");
  });
});

describe("CloudAssetClient", () => {
  test("listAssets hits the versioned path with every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new CloudAssetClient({ fetch });
    const page = await client.listAssets({
      parent: "projects/my-project",
      assetTypes: ["compute.googleapis.com/Disk", "compute.googleapis.com.*"],
      contentType: "RESOURCE",
      pageSize: 25,
      pageToken: "next-token",
      readTime: "2024-05-01T09:00:00Z",
    });

    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("GET");
    expect(call.headers.get("Accept")).toBe("application/json");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://cloudasset.googleapis.com");
    expect(url.pathname).toBe("/v1p5beta1/projects/my-project/assets");
    expect(url.searchParams.get("assetTypes")).toBe("compute.googleapis.com/Disk,compute.googleapis.com.*");
    expect(url.searchParams.get("contentType")).toBe("RESOURCE");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("next-token");
    expect(url.searchParams.get("readTime")).toBe("2024-05-01T09:00:00Z");
  });

  test("listAssets forwards the global parameters and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "client-key", baseUrl: "https://example.test/" });
    await client.listAssets({
      parent: "organizations/1234",
      xgafv: "2",
      alt: "json",
      callback: "cb",
      fields: "assets(name)",
      prettyPrint: true,
      quotaUser: "quota-1",
      uploadProtocol: "raw",
      uploadType: "media",
      key: "call-key",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1p5beta1/organizations/1234/assets");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("fields")).toBe("assets(name)");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("listAssets sends the OAuth bearer token and encodes multi-segment parents", async () => {
    const { fetch, calls } = mockFetch(() => json({ assets: [] }));
    const client = new CloudAssetClient({ fetch, accessToken: "ya29.token" });
    await client.listAssets({ parent: "projects/demo/extra" });
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(new URL(call.url).pathname).toBe("/v1p5beta1/projects/demo/extra/assets");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new CloudAssetClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAssets({ parent: "projects/p" })).resolves.toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new CloudAssetClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAssets({ parent: "projects/p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad parent" } }, 400));
    const client = new CloudAssetClient({ fetch, maxRetries: 3 });
    await expect(client.listAssets({ parent: "projects/p" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudAssetClient({ fetch, maxRetries: 0 });
    await expect(client.listAssets({ parent: "projects/p" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudAssetClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAssets({ parent: "projects/p" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("blocks path traversal, unsupported protocols and CRLF header injection", async () => {
    const client = new CloudAssetClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listAssets({ parent: "projects/../secrets" })).rejects.toThrow("Path traversal");
    await expect(client.listAssets({ parent: "projects/a\r\nX-Injected: 1" })).rejects.toThrow("CRLF");
    expect(() => new CloudAssetClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1p5beta1/x/assets")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /v1p5beta1/{parent}/assets"]);
    expect(MCP_TOOLS[0]?.operationId).toBe("cloudasset.assets.list");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("cloudasset_assets_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new CloudAssetClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cloudasset_assets_list");
    if (!tool) {
      throw new Error("cloudasset_assets_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", pageSize: 10, contentType: "IAM_POLICY" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p5beta1/projects/demo/assets");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("contentType")).toBe("IAM_POLICY");
  });

  test("callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const server = createMcpServer(new CloudAssetClient({ fetch }));
    const invalid = await server.callTool("cloudasset_assets_list", { parent: "", pageSize: 5000 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cloudasset_assets_list", { parent: "projects/demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports the catalogue", async () => {
    const server = createMcpServer(new CloudAssetClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(MCP_SERVER.name).toBe("apisguru-apis-googleapis.com-cloudasset-v1p5beta1-openapi");
    expect(MCP_SERVER.tools).toHaveLength(1);
  });
});
