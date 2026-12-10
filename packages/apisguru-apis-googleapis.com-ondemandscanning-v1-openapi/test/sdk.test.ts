import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OnDemandScanningClient,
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

const operation = {
  name: "projects/demo/locations/europe-west1/operations/op-1",
  done: true,
  response: { "@type": "type.googleapis.com/google.protobuf.Empty" },
};

const vulnerabilityPage = {
  occurrences: [
    {
      name: "projects/demo/occurrences/occ-1",
      kind: "VULNERABILITY",
      vulnerability: {
        severity: "HIGH",
        cvssScore: 7.5,
        shortDescription: "Outdated openssl",
        packageIssue: [{ affectedPackage: "openssl", affectedCpeUri: "cpe:/o:debian:debian_linux:11" }],
      },
    },
  ],
  nextPageToken: "next-page",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "POST /v1/{name}:wait",
      "POST /v1/{parent}/scans:analyzePackages",
      "GET /v1/{parent}/vulnerabilities",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OnDemandScanningClient", () => {
  test("getOperation and deleteOperation share the /v1/{name} path with distinct verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json({}) : json(operation)
    );
    const client = new OnDemandScanningClient({ fetch, token: "tkn-123" });
    const name = "projects/demo/locations/europe-west1/operations/op-1";
    const fetched = await client.getOperation(name);
    expect(fetched.done).toBe(true);
    const deleted = await client.deleteOperation(name);
    expect(deleted).toEqual({});
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET /v1/${name}`,
      `DELETE /v1/${name}`,
    ]);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tkn-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOperations forwards filter, pageSize and pageToken as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [operation], nextPageToken: "tok" }));
    const client = createClient({ fetch });
    const result = await client.listOperations("projects/demo/locations/europe-west1", {
      filter: "done=true",
      pageSize: 5,
      pageToken: "abc",
      prettyPrint: true,
      alt: "json",
    });
    expect(result.operations?.[0]?.name).toBe(operation.name);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/europe-west1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("cancelOperation posts to the :cancel verb and waitOperation carries the timeout", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OnDemandScanningClient({ fetch });
    const name = "projects/demo/locations/europe-west1/operations/op-1";
    await client.cancelOperation(name, {});
    const waited = await client.waitOperation(name, { timeout: "30s" });
    expect(waited.done).toBe(true);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST /v1/${name}:cancel`,
      `POST /v1/${name}:wait`,
    ]);
    expect(calls[0]?.body).toBe("{}");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("timeout")).toBe("30s");
  });

  test("analyzePackages sends the request body to the scans:analyzePackages endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OnDemandScanningClient({ fetch });
    const parent = "projects/demo/locations/europe-west1";
    const result = await client.analyzePackages(parent, {
      resourceUri: "gcr.io/demo/image@sha256:abc",
      packages: [{ package: "openssl", version: "1.0.0", packageType: "OS" }],
    });
    expect(result.name).toBe(operation.name);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${parent}/scans:analyzePackages`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as { resourceUri?: string; packages?: unknown[] };
    expect(sent.resourceUri).toBe("gcr.io/demo/image@sha256:abc");
    expect(sent.packages).toHaveLength(1);
  });

  test("listVulnerabilities decodes occurrences with pagination", async () => {
    const { fetch, calls } = mockFetch(() => json(vulnerabilityPage));
    const client = new OnDemandScanningClient({ fetch });
    const parent = "projects/demo/locations/europe-west1/scans/scan-1";
    const page = await client.listVulnerabilities(parent, { pageSize: 1 });
    expect(page.nextPageToken).toBe("next-page");
    expect(page.occurrences?.[0]?.vulnerability?.severity).toBe("HIGH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${parent}/vulnerabilities`);
    expect(url.searchParams.get("pageSize")).toBe("1");
  });

  test("rejects path traversal and control characters in resource names", async () => {
    const client = new OnDemandScanningClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getOperation("projects/demo/../../secret")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getOperation("projects/demo\r\nX-Injected: 1")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => new OnDemandScanningClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "a" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 with Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }) : json(operation)
    );
    const client = new OnDemandScanningClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/demo/locations/l/operations/o")).resolves.toEqual(operation);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures and malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new OnDemandScanningClient({ fetch: notFound.fetch, maxRetries: 2 });
    const error = await client.getOperation("projects/demo/locations/l/operations/o").catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { message: "missing" } });
    }
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OnDemandScanningClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations("projects/demo/locations/l")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards caller abort signals and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OnDemandScanningClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("projects/demo/locations/l/operations/o", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );

    const injected = new OnDemandScanningClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getOperation("projects/demo/locations/l/operations/o")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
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

  test("get_operation handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const tools = createMcpTools(new OnDemandScanningClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_operation");
    if (!tool) {
      throw new Error("get_operation tool missing");
    }
    const result = await tool.handler({ name: "projects/demo/locations/l/operations/o" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(operation));
    expect(calls).toHaveLength(1);
  });

  test("analyze_packages validates its body schema before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const server = createMcpServer(new OnDemandScanningClient({ fetch }));
    const invalid = await server.callTool("analyze_packages", {
      parent: "projects/demo/locations/europe-west1",
      body: { unexpected: true },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("analyze_packages", {
      parent: "projects/demo/locations/europe-west1",
      body: { resourceUri: "gcr.io/demo/image", packages: [{ package: "zlib" }] },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures are reported as tool errors and unknown tools are rejected", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OnDemandScanningClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_vulnerabilities", {
      parent: "projects/demo/locations/europe-west1/scans/scan-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-ondemandscanning-v1-openapi");
  });
});
