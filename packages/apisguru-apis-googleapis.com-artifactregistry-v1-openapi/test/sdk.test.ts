import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  ArtifactRegistryApiError,
  ArtifactRegistryClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  buildUrl,
  encodeResourcePath,
} from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): ArtifactRegistryClient {
  return new ArtifactRegistryClient({
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 5_000,
  });
}

function bodyText(body: BodyInit | null | undefined): string {
  if (body instanceof ArrayBuffer) {
    return new TextDecoder().decode(new Uint8Array(body));
  }
  return String(body);
}

const PARENT = "projects/p1/locations/us-central1/repositories/repo1";

describe("ArtifactRegistryClient", () => {
  test("uses the spec server URL as the default base URL", () => {
    const client = new ArtifactRegistryClient();
    expect(client.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(DEFAULT_BASE_URL).toBe("https://artifactregistry.googleapis.com");
  });

  test("listRepositories issues a bearer-authenticated GET with pagination", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { repositories: [{ name: `${PARENT}/r` }], nextPageToken: "n1" })
    );
    const client = makeClient(fetch);
    const page = await client.listRepositories(PARENT, { pageSize: 5, pageToken: "t0" });
    expect(page.repositories).toHaveLength(1);
    expect(page.nextPageToken).toBe("n1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://artifactregistry.googleapis.com/v1/${PARENT}/repositories?pageSize=5&pageToken=t0`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createRepository sends a JSON body and query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createRepository(PARENT, { name: `${PARENT}/new`, format: "DOCKER" }, { repositoryId: "new" });
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.url).toContain("repositoryId=new");
    expect(JSON.parse(bodyText(calls[0]?.body))).toEqual({ name: `${PARENT}/new`, format: "DOCKER" });
  });

  test("getPythonPackage forwards the view enum and keeps the resource name hierarchy", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${PARENT}/pythonPackages/pkg:1.0.0` }));
    const client = makeClient(fetch);
    const pkg = await client.getPythonPackage(`${PARENT}/pythonPackages/pkg:1.0.0`, { view: "FULL" });
    expect(pkg.name).toEndWith("pkg:1.0.0");
    expect(calls[0]?.url).toBe(
      `https://artifactregistry.googleapis.com/v1/${PARENT}/pythonPackages/pkg:1.0.0?view=FULL`
    );
  });

  test("deleteVersion passes force and returns the long-running operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2", done: true }));
    const client = makeClient(fetch);
    const op = await client.deleteVersion(`${PARENT}/packages/p/versions/v1`, { force: true });
    expect(op.done).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain("force=true");
  });

  test("uploadAptArtifact posts raw bytes as application/octet-stream", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operation: { name: "operations/op-3" } }));
    const client = makeClient(fetch);
    const res = await client.uploadAptArtifact(PARENT, "deb-payload");
    expect(res.operation?.name).toBe("operations/op-3");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.url).toBe(`https://artifactregistry.googleapis.com/v1/${PARENT}/aptArtifacts:create`);
    expect(bodyText(calls[0]?.body)).toBe("deb-payload");
  });

  test("importYumArtifacts serialises the GCS source body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-4" }));
    const client = makeClient(fetch);
    await client.importYumArtifacts(PARENT, { gcsSource: { uris: ["gs://bucket/rpm"], useWildcards: true } });
    expect(calls[0]?.url).toBe(`https://artifactregistry.googleapis.com/v1/${PARENT}/yumArtifacts:import`);
    expect(JSON.parse(bodyText(calls[0]?.body))).toEqual({
      gcsSource: { uris: ["gs://bucket/rpm"], useWildcards: true },
    });
  });

  test("listFiles passes filter and orderBy query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { files: [] }));
    const client = makeClient(fetch);
    await client.listFiles(PARENT, { filter: 'name="a"', orderBy: "name", pageSize: 3 });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("filter")).toBe('name="a"');
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.get("pageSize")).toBe("3");
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy(PARENT, { "options.requestedPolicyVersion": 3 });
    expect(policy.version).toBe(3);
    expect(calls[0]?.url).toBe(
      `https://artifactregistry.googleapis.com/v1/${PARENT}:getIamPolicy?options.requestedPolicyVersion=3`
    );
  });

  test("testIamPermissions returns the granted subset", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { permissions: ["artifactregistry.repositories.get"] })
    );
    const client = makeClient(fetch);
    const res = await client.testIamPermissions(PARENT, { permissions: ["artifactregistry.repositories.get"] });
    expect(res.permissions).toEqual(["artifactregistry.repositories.get"]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://artifactregistry.googleapis.com/v1/${PARENT}:testIamPermissions`);
  });

  test("updateTag patches a tag with an update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${PARENT}/tags/t1`, version: "v2" }));
    const client = makeClient(fetch);
    const tag = await client.updateTag(`${PARENT}/tags/t1`, { version: "v2" }, { updateMask: "version" });
    expect(tag.version).toBe("v2");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toContain("updateMask=version");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { packages: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listPackages(PARENT);
    expect(page.packages).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "1" })
        : jsonResponse(200, { versions: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.listVersions(PARENT);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces an ArtifactRegistryApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Requested entity was not found.", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.listTags(PARENT).catch((e: unknown) => e);
    expect(err instanceof ArtifactRegistryApiError).toBe(true);
    const apiError = err as ArtifactRegistryApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Requested entity was not found.");
  });

  test("does not retry a non-retryable 400 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { error: { message: "bad request" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listDockerImages(PARENT)).rejects.toBeInstanceOf(ArtifactRegistryApiError);
    expect(calls).toHaveLength(1);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      })) as typeof globalThis.fetch;
    const client = makeClient(slowFetch, { timeoutMs: 5 });
    await expect(client.listLocations("projects/p1")).rejects.toThrow(/aborted by timeout/);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ArtifactRegistryClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/p1");
    await client.listLocations("projects/p1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects header injection through configured headers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new ArtifactRegistryClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.listLocations("projects/p1")).rejects.toThrow(/CR or LF/);
    expect(calls).toHaveLength(0);
  });
});

describe("buildUrl", () => {
  test("keeps hierarchical resource names and appends the query string", () => {
    const url = buildUrl(
      "https://artifactregistry.googleapis.com",
      "/v1/{parent}/packages",
      { parent: "projects/p1/locations/us-central1" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe(
      "https://artifactregistry.googleapis.com/v1/projects/p1/locations/us-central1/packages?pageSize=10"
    );
  });

  test("percent-encodes each resource segment but keeps RFC 3986 sub-delims", () => {
    const url = buildUrl("https://artifactregistry.googleapis.com", "/v1/{name}", { name: "projects/p1/tags/a b:c" });
    expect(url).toBe("https://artifactregistry.googleapis.com/v1/projects/p1/tags/a%20b:c");
  });

  test("rejects path traversal segments", () => {
    expect(() =>
      buildUrl("https://artifactregistry.googleapis.com", "/v1/{name}", { name: "projects/../admin" })
    ).toThrow(/Unsafe path parameter/);
  });

  test("rejects CR or LF in path parameters", () => {
    expect(() =>
      buildUrl("https://artifactregistry.googleapis.com", "/v1/{name}", { name: "projects/p1\r\nX: 1" })
    ).toThrow(/CR or LF/);
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow(/Unsupported protocol/);
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://artifactregistry.googleapis.com", "/v1/{parent}/tags")).toThrow(
      /Missing required path parameter/
    );
  });

  test("does not let query values break the URL structure", () => {
    const url = buildUrl(
      "https://artifactregistry.googleapis.com",
      "/v1/{name}",
      { name: "projects/p1" },
      { q: "a\r\nX-Injected: 1" }
    );
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(new URL(url).searchParams.get("q")).toBe("a\r\nX-Injected: 1");
  });
});

describe("encodeResourcePath", () => {
  test("preserves slashes between segments", () => {
    expect(encodeResourcePath("a/b/c")).toBe("a/b/c");
  });

  test("keeps the colon qualifier of a version name", () => {
    expect(encodeResourcePath("projects/p1/versions/sha256:abcdef")).toBe("projects/p1/versions/sha256:abcdef");
  });

  test("rejects empty segments and empty input", () => {
    expect(() => encodeResourcePath("")).toThrow(/must not be empty/);
    expect(() => encodeResourcePath("a//b")).toThrow(/Unsafe path parameter segment/);
  });

  test("rejects backslashes", () => {
    expect(() => encodeResourcePath("a\\b")).toThrow(/backslash/);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("repositories list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { repositories: [{ name: PARENT }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("artifactregistry_repositories_list", { parent: PARENT }, client);
    expect(result).toEqual({ repositories: [{ name: PARENT }] });
    expect(calls[0]?.url).toBe(`https://artifactregistry.googleapis.com/v1/${PARENT}/repositories`);
  });

  test("tags create handler validates and forwards the body and tagId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${PARENT}/tags/t1` }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "artifactregistry_tags_create",
      { parent: PARENT, tagId: "t1", body: { name: `${PARENT}/tags/t1`, version: "v1" } },
      client
    );
    expect(result).toEqual({ name: `${PARENT}/tags/t1` });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("tagId=t1");
    expect(JSON.parse(bodyText(calls[0]?.body))).toEqual({ name: `${PARENT}/tags/t1`, version: "v1" });
  });

  test("apt upload handler converts the string payload into octet-stream bytes", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operation: { name: "operations/op-9" } }));
    const client = makeClient(fetch);
    await callMcpTool("artifactregistry_aptArtifacts_upload", { parent: PARENT, body: "deb-bytes" }, client);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(bodyText(calls[0]?.body)).toBe("deb-bytes");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("artifactregistry_repositories_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("iam set policy handler is authenticated and posts the policy", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 1, etag: "abc" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "artifactregistry_iamPolicy_set",
      {
        resource: PARENT,
        body: { policy: { version: 1, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] } },
      },
      client
    );
    expect(result).toEqual({ version: 1, etag: "abc" });
    expect(calls[0]?.url).toBe(`https://artifactregistry.googleapis.com/v1/${PARENT}:setIamPolicy`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-artifactregistry-v1-openapi", "test"))
    ).toBe(true);
  });
});
