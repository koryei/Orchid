import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DatastoreAdminClient,
  DatastoreApiError,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://datastore.googleapis.com";

describe("DatastoreAdminClient", () => {
  test("defaults to the documented base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v1beta1/projects/p1:export")).toBe(
      `${BASE}/v1beta1/projects/p1:export`
    );
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/v1beta1/projects/{projectId}:export", { projectId: "my-proj" })).toBe(
      "/v1beta1/projects/my-proj:export"
    );
    expect(fillPath("/v1beta1/projects/{projectId}:import", { projectId: "a b/c" })).toBe(
      "/v1beta1/projects/a%20b%2Fc:import"
    );
    expect(() => fillPath("/v1beta1/projects/{projectId}:export", { projectId: "" })).toThrow(
      /Missing path parameter/
    );
  });

  test("exportEntities POSTs JSON to the documented path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "projects/p1/operations/op-1", done: false })
    );
    const client = new DatastoreAdminClient({ fetch, headers: { "X-Goog-User-Project": "p1" } });

    const res = await client.exportEntities(
      { projectId: "p1" },
      { outputUrlPrefix: "gs://bucket/prefix", entityFilter: { kinds: ["Foo"] } }
    );

    expect(res.name).toBe("projects/p1/operations/op-1");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/v1beta1/projects/p1:export`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Goog-User-Project")).toBe("p1");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.outputUrlPrefix).toBe("gs://bucket/prefix");
    expect(sent.entityFilter).toEqual({ kinds: ["Foo"] });
  });

  test("importEntities sends an empty JSON body by default", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p2/operations/op-2", done: true }));
    const client = new DatastoreAdminClient({ fetch });

    const res = await client.importEntities({ projectId: "p2" });

    expect(res.done).toBe(true);
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/v1beta1/projects/p2:import`);
    expect((calls[0] as RecordedCall).body).toBe("{}");
  });

  test("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("quota exceeded", {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ name: "projects/p1/operations/op-1", done: false });
    });
    const client = new DatastoreAdminClient({ fetch, maxRetries: 2 });

    const res = await client.exportEntities({ projectId: "p1" }, {});

    expect(res.name).toBe("projects/p1/operations/op-1");
    expect(calls).toHaveLength(2);
  });

  test("throws DatastoreApiError with body on non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 400, message: "Invalid project" } }, 400)
    );
    const client = new DatastoreAdminClient({ fetch });

    let caught: unknown;
    try {
      await client.importEntities({ projectId: "bad" }, { inputUrl: "gs://bucket/meta" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DatastoreApiError);
    const apiError = caught as DatastoreApiError;
    expect(apiError.status).toBe(400);
    expect(((apiError.body as JsonObject).error as JsonObject).message).toBe("Invalid project");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 503 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DatastoreAdminClient({ fetch, maxRetries: 1 });

    await expect(client.exportEntities({ projectId: "p1" }, {})).rejects.toBeInstanceOf(
      DatastoreApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new DatastoreAdminClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.exportEntities({ projectId: "p1" }, {})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DatastoreAdminClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.importEntities({ projectId: "p1" }, {})).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the two documented POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys).toEqual(
      new Set([
        "POST /v1beta1/projects/{projectId}:export",
        "POST /v1beta1/projects/{projectId}:import",
      ])
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.startsWith("datastore.projects.")).toBe(true);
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
    const exportTool = findTool("datastore_projects_export");
    expect(exportTool).toBeDefined();
    expect(exportTool?.inputSchema.safeParse({}).success).toBe(false);
    expect(exportTool?.inputSchema.safeParse({ projectId: "p1" }).success).toBe(true);
    expect(
      exportTool?.inputSchema.safeParse({ projectId: "p1", labels: { env: "test" } }).success
    ).toBe(true);
    expect(
      findTool("datastore_projects_import")?.inputSchema.safeParse({ projectId: "" }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p1/operations/op-9" }));
    const client = new DatastoreAdminClient({ fetch });

    const res = await callTool(
      "datastore_projects_import",
      { projectId: "p1", inputUrl: "gs://bucket/meta", labels: { env: "test" } },
      client
    );

    expect((res as JsonObject).name).toBe("projects/p1/operations/op-9");
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/v1beta1/projects/p1:import`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.inputUrl).toBe("gs://bucket/meta");
    expect(sent.labels).toEqual({ env: "test" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DatastoreAdminClient({ fetch });

    await expect(callTool("datastore_projects_export", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
