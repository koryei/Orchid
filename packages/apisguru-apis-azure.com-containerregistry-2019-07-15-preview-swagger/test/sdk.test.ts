import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RegistryClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SPEC_ENDPOINTS = [
  "GET /acr/v1/_catalog",
  "DELETE /acr/v1/{name}",
  "GET /acr/v1/{name}",
  "PATCH /acr/v1/{name}",
  "GET /acr/v1/{name}/_manifests",
  "GET /acr/v1/{name}/_manifests/{reference}",
  "PATCH /acr/v1/{name}/_manifests/{reference}",
  "GET /acr/v1/{name}/_tags",
  "DELETE /acr/v1/{name}/_tags/{reference}",
  "GET /acr/v1/{name}/_tags/{reference}",
  "PATCH /acr/v1/{name}/_tags/{reference}",
  "POST /oauth2/exchange",
  "GET /oauth2/token",
  "POST /oauth2/token",
  "GET /v2/",
  "GET /v2/_catalog",
  "DELETE /v2/{name}/manifests/{reference}",
  "GET /v2/{name}/manifests/{reference}",
  "PUT /v2/{name}/manifests/{reference}",
  "GET /v2/{name}/tags/list",
];

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers every OpenAPI operation", () => {
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("RegistryClient", () => {
  test("getAcrRepositories sends paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ repositories: ["production/alpine"] }));
    const client = new RegistryClient({ fetch, baseUrl: "https://registry.test" });
    const result = await client.getAcrRepositories({ last: "alpha", n: 5 });
    expect(result.repositories).toEqual(["production/alpine"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/acr/v1/_catalog");
    expect(url.searchParams.get("last")).toBe("alpha");
    expect(url.searchParams.get("n")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("basic auth header is generated from credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ repositories: [] }));
    const client = createClient({ fetch, username: "user", password: "secret" });
    await client.getRepositories();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:secret")}`);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/_catalog");
  });

  test("repository, manifest and tag attribute calls hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ imageName: "nanoserver" }, 200));
    const client = new RegistryClient({ fetch });
    await client.getAcrRepositoryAttributes("nanoserver");
    await client.getAcrManifests("nanoserver", { orderby: "time asc" });
    await client.getAcrManifestAttributes("nanoserver", "sha256:abc");
    await client.getAcrTags("nanoserver", { digest: "sha256:abc" });
    await client.getAcrTagAttributes("test/bash", "tagName");
    await client.getTagList("nanoserver");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /acr/v1/nanoserver",
      "GET /acr/v1/nanoserver/_manifests",
      "GET /acr/v1/nanoserver/_manifests/sha256:abc",
      "GET /acr/v1/nanoserver/_tags",
      "GET /acr/v1/test/bash/_tags/tagName",
      "GET /v2/nanoserver/tags/list",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("orderby")).toBe("time asc");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("digest")).toBe("sha256:abc");
  });

  test("PATCH and DELETE methods send the right verb and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new RegistryClient({ fetch });
    await client.updateAcrRepositoryAttributes("nanoserver", { deleteEnabled: true });
    await client.updateAcrManifestAttributes("nanoserver", "sha256:abc", { readEnabled: false });
    await client.updateAcrTagAttributes("nanoserver", "tag", { writeEnabled: true });
    await client.deleteAcrTag("nanoserver", "tag");
    await client.deleteManifest("alpine", "3.7");
    await client.deleteAcrRepository("nanoserver");
    await client.getDockerRegistryV2Support();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "PATCH /acr/v1/nanoserver",
      "PATCH /acr/v1/nanoserver/_manifests/sha256:abc",
      "PATCH /acr/v1/nanoserver/_tags/tag",
      "DELETE /acr/v1/nanoserver/_tags/tag",
      "DELETE /v2/alpine/manifests/3.7",
      "DELETE /acr/v1/nanoserver",
      "GET /v2/",
    ]);
    expect(calls[0]?.body).toBe(JSON.stringify({ deleteEnabled: true }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("token endpoints encode form bodies and query scopes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("exchange") ? json({ refresh_token: "r" }) : json({ access_token: "a" })
    );
    const client = new RegistryClient({ fetch });
    const refresh = await client.getAcrRefreshTokenFromExchange({
      grant_type: "access_token",
      service: "someregistry",
      access_token: "aad",
    });
    expect(refresh.refresh_token).toBe("r");
    await client.getAcrAccessTokenFromLogin({
      service: "someregistry",
      scope: ["registry:catalog:*", "repo:x:pull"],
    });
    await client.getAcrAccessToken({
      grant_type: "refresh_token",
      service: "someregistry",
      scope: "registry:catalog:*",
      refresh_token: "r",
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("grant_type=access_token&service=someregistry&access_token=aad");
    const loginUrl = new URL(calls[1]?.url ?? "");
    expect(loginUrl.searchParams.get("scope")).toBe("registry:catalog:* repo:x:pull");
    expect(calls[2]?.method).toBe("POST");
    expect(calls[2]?.body).toContain("refresh_token=r");
  });

  test("manifest read and write use the docker media type", async () => {
    const manifest = { schemaVersion: 2, mediaType: "application/vnd.docker.distribution.manifest.v2+json" };
    const { fetch, calls } = mockFetch(() => json(manifest, 201));
    const client = new RegistryClient({ fetch });
    const pulled = await client.getManifest("hello-world", "latest", {
      accept: "application/vnd.docker.distribution.manifest.v2+json",
    });
    expect(pulled.schemaVersion).toBe(2);
    await client.createManifest("hello-world", "latest", manifest);
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.docker.distribution.manifest.v2+json");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe(
      "application/vnd.docker.distribution.manifest.v2+json"
    );
    expect(calls[1]?.body).toBe(JSON.stringify(manifest));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ repositories: ["a"] })
    );
    const client = new RegistryClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRepositories()).resolves.toEqual({ repositories: ["a"] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "UNAVAILABLE" }] }, 503));
    const client = new RegistryClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTagList("alpine").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "UNAVAILABLE" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "UNAUTHORIZED" }] }, 401));
    const client = new RegistryClient({ fetch, maxRetries: 3 });
    await expect(client.getManifest("alpine", "latest")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RegistryClient({ fetch, maxRetries: 0 });
    await expect(client.getRepositories()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and CRLF injection", async () => {
    const client = new RegistryClient({ baseUrl: "https://registry.test" });
    await expect(client.getTagList("../admin")).rejects.toThrow("Path traversal blocked");
    await expect(client.getTagList("a\r\nX-Injected: 1")).rejects.toThrow("Invalid CRLF sequence");
    expect(() => new RegistryClient({ baseUrl: "ftp://registry.test" }).buildUrl("/v2/")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RegistryClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRepositories({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("schemas are strict and reject unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the underlying SDK calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ imageName: "nanoserver", tags: [] }));
    const tools = createMcpTools(new RegistryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_acr_tags");
    if (!tool) {
      throw new Error("get_acr_tags tool missing");
    }
    const result = await tool.handler({ name: "nanoserver", n: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("nanoserver");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("n")).toBe("2");
  });

  test("mutating tool handlers issue the right requests", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new RegistryClient({ fetch }));
    const result = await server.callTool("delete_acr_tag", { name: "nanoserver", reference: "tag" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/acr/v1/nanoserver/_tags/tag");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "UNAUTHORIZED" }] }, 401));
    const server = createMcpServer(new RegistryClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_acr_tags", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_acr_tags", { name: "nanoserver" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new RegistryClient({ baseUrl: "https://registry.test" }));
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
    await expect(server.callTool("does_not_exist", {})).resolves.toEqual({
      content: [{ type: "text", text: "Unknown tool: does_not_exist" }],
      isError: true,
    });
  });
});
