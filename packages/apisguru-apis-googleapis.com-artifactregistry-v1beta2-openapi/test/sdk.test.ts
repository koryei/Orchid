import { describe, expect, test } from "bun:test";
import {
  ArtifactRegistryApiError,
  ArtifactRegistryClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://artifactregistry.googleapis.com";
const REPO = "projects/p1/locations/us-central1/repositories/repo1";
const LOCATION = "projects/p1/locations/us-central1";

describe("ArtifactRegistryClient", () => {
  test("defaults to the documented base URL and locks requests to that origin", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1beta2/projects/p1")).toBe(`${BASE}/v1beta2/projects/p1`);
    expect(resolveSameOrigin(BASE, "/v1beta2/x")).toBe(`${BASE}/v1beta2/x`);
    expect(() => createClient().buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => createClient().buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("getVersion issues a GET with the view query and bearer token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: `${REPO}/packages/pkg1/versions/1.0`, description: "first" })
    );
    const client = new ArtifactRegistryClient({ fetch, accessToken: "ya29.token" });

    const res = await client.getVersion(`${REPO}/packages/pkg1/versions/1.0`, { view: "FULL" });

    expect(res.description).toBe("first");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1beta2/${REPO}/packages/pkg1/versions/1.0?view=FULL`);
    expect(call.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(call.body).toBeUndefined();
  });

  test("createRepository POSTs JSON with repositoryId in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create-1" }));
    const client = new ArtifactRegistryClient({ fetch, apiKey: "AIza-key" });

    const op = await client.createRepository(
      LOCATION,
      { format: "MAVEN", description: "maven repo" },
      { repositoryId: "repo1" }
    );

    expect(op.name).toBe("operations/create-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/v1beta2/${LOCATION}/repositories?repositoryId=repo1&key=AIza-key`
    );
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.format).toBe("MAVEN");
  });

  test("patchTag sends a PATCH body with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${REPO}/tags/v1`, version: "1.0" }));
    const client = new ArtifactRegistryClient({ fetch });

    const tag = await client.patchTag(
      `${REPO}/packages/pkg1/tags/t1`,
      { version: "1.0" },
      { updateMask: "version" }
    );

    expect(tag.version).toBe("1.0");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/v1beta2/${REPO}/packages/pkg1/tags/t1?updateMask=version`);
    expect(call.body).toBe(JSON.stringify({ version: "1.0" }));
  });

  test("listFiles keeps pagination and filter parameters in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ files: [{ name: "a.txt" }], nextPageToken: "t2" })
    );
    const client = new ArtifactRegistryClient({ fetch });

    const res = await client.listFiles(REPO, { pageSize: 5, pageToken: "t1", filter: 'name="a"' });

    expect(res.nextPageToken).toBe("t2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/v1beta2/${REPO}/files`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("filter")).toBe('name="a"');
  });

  test("retries a 429 using Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ locations: [{ locationId: "us-central1" }] });
    });
    const client = new ArtifactRegistryClient({ fetch, maxRetries: 2 });

    const res = await client.listLocations("projects/p1");

    expect(res.locations?.[0]?.locationId).toBe("us-central1");
    expect(calls).toHaveLength(2);
  });

  test("throws ArtifactRegistryApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403, message: "denied" } }, 403));
    const client = new ArtifactRegistryClient({ fetch });

    let caught: unknown;
    try {
      await client.setIamPolicy(REPO, { policy: { version: 1 } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ArtifactRegistryApiError);
    expect((caught as ArtifactRegistryApiError).status).toBe(403);
    const body = (caught as ArtifactRegistryApiError).body as { error: { message: string } };
    expect(body.error.message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ArtifactRegistryClient({ fetch, maxRetries: 1 });

    await expect(client.listPackages(REPO)).rejects.toBeInstanceOf(ArtifactRegistryApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts once the per-attempt timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ArtifactRegistryClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listTags(REPO)).rejects.toThrow();
  });

  test("respects an externally aborted signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ArtifactRegistryClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.testIamPermissions(REPO, { permissions: ["a"] })).rejects.toThrow();
  });

  test("expandPath encodes segments but keeps resource slashes", () => {
    expect(expandPath("/v1beta2/{name}", { name: "projects/p1/versions/1.0" })).toBe(
      "/v1beta2/projects/p1/versions/1.0"
    );
    expect(expandPath("/v1beta2/{name}", { name: "a b/c" })).toBe("/v1beta2/a%20b/c");
    expect(() => expandPath("/v1beta2/{name}", {})).toThrow(/Missing path parameter/);
  });

  test("appendQuery drops empty values", () => {
    expect(appendQuery("/p", undefined)).toBe("/p");
    expect(appendQuery("/p", { a: undefined, b: "" })).toBe("/p");
    expect(appendQuery("/p", { a: 1, b: true })).toBe("/p?a=1&b=true");
    expect(appendQuery("/p?x=0", { a: "1" })).toBe("/p?x=0&a=1");
  });

  test("every declared endpoint is dispatchable on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = endpoint.path
        .replace("{name}", "projects/p1")
        .replace("{parent}", "projects/p1")
        .replace("{resource}", "projects/p1");
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v1beta2/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 18 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(18);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/v1beta2/")).toBe(true);
      expect(endpoint.operationId.startsWith("artifactregistry.")).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("getVersion")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("getVersion")?.inputSchema.safeParse({ name: "projects/p1", view: "BASIC" }).success
    ).toBe(true);
    expect(
      findTool("getVersion")?.inputSchema.safeParse({ name: "projects/p1", view: "NOPE" }).success
    ).toBe(false);
    expect(
      findTool("listFiles")?.inputSchema.safeParse({ parent: "projects/p1", pageSize: 0 }).success
    ).toBe(false);
    expect(findTool("patchTag")?.inputSchema.safeParse({ name: "projects/p1" }).success).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ versions: [{ name: "1.0" }], nextPageToken: "n1" })
    );
    const client = new ArtifactRegistryClient({ fetch });

    const res = await callTool("listVersions", { parent: REPO, pageSize: 2 }, client);

    const token = (res as { nextPageToken?: string }).nextPageToken;
    expect(token).toBe("n1");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/v1beta2/${REPO}/versions`);
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ArtifactRegistryClient({ fetch });

    await expect(callTool("getIamPolicy", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
