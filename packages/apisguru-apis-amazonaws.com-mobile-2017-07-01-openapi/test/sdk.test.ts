import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MobileApiError,
  MobileClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, buildPath, expandPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://mobile.us-east-1.amazonaws.com";

describe("MobileClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/projects")).toBe(`${BASE}/projects`);
    expect(new MobileClient({ region: "eu-west-1" }).buildUrl("/bundles")).toBe(
      "https://mobile.eu-west-1.amazonaws.com/bundles"
    );
  });

  test("createProject POSTs the JSON body with query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ details: { projectId: "p-1", name: "demo", state: "NORMAL" } })
    );
    const client = new MobileClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createProject({
      contents: "yaml: true",
      name: "demo",
      region: "us-west-2",
    });

    expect(res.details?.projectId).toBe("p-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/projects?name=demo&region=us-west-2`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ contents: "yaml: true" });
  });

  test("listProjects sends a GET with pagination query parameters and no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ projects: [{ projectId: "p-1", name: "demo" }], nextToken: "page-2" })
    );
    const client = new MobileClient({ fetch });

    const res = await client.listProjects({ maxResults: 10, nextToken: "page-1" });

    expect(res.projects?.[0]?.projectId).toBe("p-1");
    expect(res.nextToken).toBe("page-2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/projects?maxResults=10&nextToken=page-1`);
    expect(call.body).toBeUndefined();
  });

  test("deleteProject expands the path parameter and uses DELETE", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ deletedResources: [{ type: "bucket", name: "b-1" }], orphanedResources: [] })
    );
    const client = new MobileClient({ fetch });

    const res = await client.deleteProject({ projectId: "p-1" });

    expect(res.deletedResources?.[0]?.name).toBe("b-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/projects/p-1`);
  });

  test("describeProject keeps projectId and syncFromResources in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ details: { projectId: "p-1", state: "SYNCING" } })
    );
    const client = new MobileClient({ fetch });

    const res = await client.describeProject({ projectId: "p-1", syncFromResources: true });

    expect(res.details?.state).toBe("SYNCING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/project?projectId=p-1&syncFromResources=true`);
  });

  test("exportBundle posts with projectId and platform query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ downloadUrl: "https://example.com/b.zip" }));

    const client = new MobileClient({ fetch });
    const res = await client.exportBundle({
      bundleId: "bundle-1",
      projectId: "p-1",
      platform: "SWIFT",
    });

    expect(res.downloadUrl).toBe("https://example.com/b.zip");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/bundles/bundle-1?projectId=p-1&platform=SWIFT`);
  });

  test("updateProject and exportProject hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        details: { projectId: "p-1" },
        downloadUrl: "https://example.com/p.zip",
        snapshotId: "s-1",
      })
    );
    const client = new MobileClient({ fetch });

    await client.updateProject({ projectId: "p-1", contents: "zip" });
    await client.exportProject({ projectId: "p-1" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/update?projectId=p-1`);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ contents: "zip" });
    expect(callAt(calls, 1).url).toBe(`${BASE}/exports/p-1`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ bundleList: [{ bundleId: "b-1" }] });
    });
    const client = new MobileClient({ fetch, maxRetries: 2 });

    const res = await client.listBundles();

    expect(res.bundleList?.[0]?.bundleId).toBe("b-1");
    expect(calls).toHaveLength(2);
  });

  test("throws MobileApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "BadRequestException", message: "bad request" }, 480)
    );
    const client = new MobileClient({ fetch });

    let caught: unknown;
    try {
      await client.describeBundle({ bundleId: "b-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MobileApiError);
    const apiError = caught as MobileApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MobileClient({ fetch, maxRetries: 1 });

    await expect(client.listProjects()).rejects.toBeInstanceOf(MobileApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MobileClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listBundles()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("url helpers", () => {
  test("buildPath drops fragments, expands parameters and appends query values", () => {
    expect(buildPath("/project#projectId", {}, { projectId: "p-1" })).toBe("/project?projectId=p-1");
    expect(buildPath("/bundles/{bundleId}", { bundleId: "a b" })).toBe("/bundles/a%20b");
    expect(buildPath("/projects", {}, { name: undefined, region: "eu" })).toBe(
      "/projects?region=eu"
    );
  });

  test("expandPath encodes values and rejects traversal or separators", () => {
    expect(expandPath("/projects/{projectId}", { projectId: "p-1" })).toBe("/projects/p-1");
    expect(() => expandPath("/projects/{projectId}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/projects/{projectId}", { projectId: ".." })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/projects/{projectId}", { projectId: "a/b" })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/projects/{projectId}", { projectId: "a\nb" })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/", { a: undefined })).toBe("/");
    expect(appendQuery("/", { a: false })).toBe("/?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin keeps the request on the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/projects")).toBe(`${BASE}/projects`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com")).toThrow(/foreign origin/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all nine OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(9);
    expect(keys.has("POST /projects")).toBe(true);
    expect(keys.has("GET /project#projectId")).toBe(true);
    expect(keys.has("POST /update#projectId")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("DescribeBundle")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeBundle")?.inputSchema.safeParse({ bundleId: "b-1" }).success).toBe(
      true
    );
    expect(
      findTool("ExportBundle")?.inputSchema.safeParse({ bundleId: "b-1", platform: "COBOL" }).success
    ).toBe(false);
    expect(findTool("ListBundles")?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ projects: [{ projectId: "p-1", name: "demo" }] })
    );
    const client = new MobileClient({ fetch });

    const res = await callTool("ListProjects", { maxResults: 5 }, client);

    const list = (res as { projects?: Array<{ projectId?: string }> }).projects;
    expect(list?.[0]?.projectId).toBe("p-1");
    expect(callAt(calls, 0).url).toBe(`${BASE}/projects?maxResults=5`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MobileClient({ fetch });

    await expect(callTool("DeleteProject", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
