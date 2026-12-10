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
  url: URL;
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
    const bodyValue = init?.body;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof bodyValue === "string" ? bodyValue : null,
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

const REGISTRY = "https://myregistry.azurecr.io";

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /acr/v1/_catalog");
    expect(keys).toContain("HEAD /v2/{name}/blobs/{digest}");
    expect(keys).toContain("PUT /{nextBlobUuidLink}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCatalog sends pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ repositories: ["production/alpine"] }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const result = await client.getCatalog({ last: "beta", n: 20 });
    expect(result.repositories).toEqual(["production/alpine"]);
    expect(calls[0]?.url.pathname).toBe("/acr/v1/_catalog");
    expect(calls[0]?.url.searchParams.get("last")).toBe("beta");
    expect(calls[0]?.url.searchParams.get("n")).toBe("20");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getRepositoryAttributes encodes namespaced repository names", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ imageName: "prod/bash", tagCount: 2, manifestCount: 1 })
    );
    const client = createClient({ baseUrl: REGISTRY, fetch });
    const attributes = await client.getRepositoryAttributes("prod/bash");
    expect(attributes.imageName).toBe("prod/bash");
    expect(calls[0]?.url.pathname).toBe("/acr/v1/prod/bash");
  });

  test("updateTagAttributes sends the attribute document as JSON", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const result = await client.updateTagAttributes("nanoserver", "latest", { writeEnabled: false });
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe("/acr/v1/nanoserver/_tags/latest");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ writeEnabled: false }));
  });

  test("listTags forwards orderby and digest filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [{ name: "v1" }] }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const tags = await client.listTags("nanoserver", { orderby: "timeasc", digest: "sha256:abc" });
    expect(tags.tags?.[0]?.name).toBe("v1");
    expect(calls[0]?.url.searchParams.get("orderby")).toBe("timeasc");
    expect(calls[0]?.url.searchParams.get("digest")).toBe("sha256:abc");
  });

  test("exchangeAadToken posts a form-encoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ refresh_token: "refresh-value" }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const token = await client.exchangeAadToken({
      grant_type: "access_token",
      service: "myregistry.azurecr.io",
      access_token: "aad-token",
    });
    expect(token.refresh_token).toBe("refresh-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("grant_type")).toBe("access_token");
    expect(form.get("service")).toBe("myregistry.azurecr.io");
    expect(form.get("access_token")).toBe("aad-token");
  });

  test("getAccessTokenFromLogin uses query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "access" }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const token = await client.getAccessTokenFromLogin({ service: "reg", scope: "registry:catalog:*" });
    expect(token.access_token).toBe("access");
    expect(calls[0]?.url.pathname).toBe("/oauth2/token");
    expect(calls[0]?.url.searchParams.get("scope")).toBe("registry:catalog:*");
  });

  test("getBlob returns raw bytes for an octet-stream response", async () => {
    const payload = new TextEncoder().encode("layer-bytes");
    const { fetch, calls } = mockFetch(
      () => new Response(payload, { status: 200, headers: { "Content-Type": "application/octet-stream" } })
    );
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const blob = await client.getBlob("prod/bash", "sha256:16463e0c");
    expect(new TextDecoder().decode(blob.bytes)).toBe("layer-bytes");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream");
    expect(calls[0]?.url.pathname).toBe("/v2/prod/bash/blobs/sha256:16463e0c");
  });

  test("checkBlob issues a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "Content-Length": "5635" } })
    );
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const result = await client.checkBlob("prod/bash", "sha256:16463e0c");
    expect(result.headers.get("Content-Length")).toBe("5635");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createManifest sends the manifest media type body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({}, 201, { "Docker-Content-Digest": "sha256:15685c48" })
    );
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const result = await client.createManifest("hello-world", "v1", { schemaVersion: 2 });
    expect(result.status).toBe(201);
    expect(result.headers.get("Docker-Content-Digest")).toBe("sha256:15685c48");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe("/v2/hello-world/manifests/v1");
    expect(calls[0]?.headers.get("Content-Type")).toBe(
      "application/vnd.docker.distribution.manifest.v2+json"
    );
  });

  test("upload link helpers do not double-encode the resumable location", async () => {
    const location = "v2/blobland/blobs/uploads/uuid?_state=abc%3D%3D&_nouploadcache=false";
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    await client.getBlobUploadStatus(location);
    expect(calls[0]?.url.pathname).toBe("/v2/blobland/blobs/uploads/uuid");
    expect(calls[0]?.url.searchParams.get("_state")).toBe("abc==");
    expect(calls[0]?.url.searchParams.get("_nouploadcache")).toBe("false");
  });

  test("endBlobUpload sends the digest query parameter and final chunk", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch });
    const result = await client.endBlobUpload("v2/blobland/blobs/uploads/uuid", {
      digest: "sha256:a05a7abc",
      data: new Uint8Array([1, 2, 3]),
    });
    expect(result.status).toBe(201);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.searchParams.get("digest")).toBe("sha256:a05a7abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("basic auth header is derived from username and password", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch, username: "user", password: "pass" });
    await client.checkV2Support();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ repositories: [] })
    );
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCatalog()).resolves.toEqual({ repositories: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "UNAVAILABLE" }] }, 503));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.checkV2Support().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "UNAVAILABLE" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "UNAUTHORIZED" }] }, 401));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch, maxRetries: 3 });
    await expect(client.getCatalog()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch, maxRetries: 0 });
    await expect(client.getCatalog()).rejects.toThrow();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ baseUrl: REGISTRY, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCatalog({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: REGISTRY });
    expect(() => client.buildUrl("/acr/v1/{name}", { name: "../secrets" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("repository_get_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ repositories: ["production/alpine"] }));
    const tools = createMcpTools(new OrchidClient({ baseUrl: REGISTRY, fetch }));
    const tool = tools.find((entry) => entry.name === "repository_get_list");
    if (!tool) {
      throw new Error("repository_get_list tool missing");
    }
    const result = await tool.handler({ n: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ repositories: ["production/alpine"] }));
  });

  test("blob_get handler returns the summarized binary response", async () => {
    const { fetch } = mockFetch(() => new Response("chunk", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ baseUrl: REGISTRY, fetch }));
    const result = await server.callTool("blob_get", { name: "prod/bash", digest: "sha256:abc" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { status: number; body: string };
    expect(payload.status).toBe(200);
    expect(payload.body).toBe("chunk");
  });

  test("invalid input and HTTP failures surface as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "UNAUTHORIZED" }] }, 401));
    const server = createMcpServer(new OrchidClient({ baseUrl: REGISTRY, fetch }));
    const invalid = await server.callTool("tag_delete", { name: "nanoserver" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_delete", { name: "nanoserver", reference: "v1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ baseUrl: REGISTRY, fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
