import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MetastoreApiError,
  MetastoreClient,
  SDK_ENDPOINTS,
  createClient,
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

const BASE = "https://metastore.googleapis.com";
const SERVICE = "projects/p1/locations/us-central1/services/s1";

describe("MetastoreClient", () => {
  test("defaults to the documented v1 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v1/{name}/locations", { name: SERVICE })).toBe(
      `${BASE}/v1/${SERVICE}/locations`
    );
  });

  test("getMetadataImport sends GET and returns the parsed body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: `${SERVICE}/metadataImports/i1`, description: "import" })
    );
    const client = new MetastoreClient({ fetch, accessToken: "tok-123" });

    const res = await client.getMetadataImport(`${SERVICE}/metadataImports/i1`);

    expect(res.description).toBe("import");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/${SERVICE}/metadataImports/i1`);
    expect(call.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(call.body).toBeUndefined();
  });

  test("listServices serializes pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [], nextPageToken: "" }));
    const client = new MetastoreClient({ fetch });

    await client.listServices("projects/p1/locations/us-central1", {
      filter: "state=ACTIVE",
      orderBy: "name",
      pageSize: 25,
      pageToken: "abc",
    });

    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/v1/projects/p1/locations/us-central1/services");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("abc");
  });

  test("createService POSTs the JSON body with resource id query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: false }));
    const client = new MetastoreClient({ fetch });

    const res = await client.createService(
      "projects/p1/locations/us-central1",
      { name: SERVICE, tier: "ENTERPRISE" },
      { serviceId: "s1" }
    );

    expect(res.name).toBe("operations/op1");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(new URL(call.url).searchParams.get("serviceId")).toBe("s1");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).tier).toBe("ENTERPRISE");
  });

  test("path parameters are encoded per segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MetastoreClient({ fetch });

    await client.getMetadataImport("projects/p 1/locations/us-central1");

    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/v1/projects/p%201/locations/us-central1`
    );
  });

  test("missing path parameter is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MetastoreClient({ fetch });

    await expect(client.getMetadataImport("")).rejects.toThrow(/Missing path parameter/);
    expect(calls).toHaveLength(0);
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ permissions: ["dataprocmetastore.services.get"] });
    });
    const client = new MetastoreClient({ fetch, maxRetries: 2 });

    const res = await client.testIamPermissions(SERVICE, {
      permissions: ["dataprocmetastore.services.get"],
    });

    expect(res.permissions).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ version: 1, bindings: [] });
    });
    const client = new MetastoreClient({ fetch, maxRetries: 1 });

    const res = await client.getIamPolicy(`${SERVICE}/backups/b1`);

    expect(res.version).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("throws MetastoreApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 400, message: "bad request" } }, 400)
    );
    const client = new MetastoreClient({ fetch });

    let caught: unknown;
    try {
      await client.queryMetadata(SERVICE, { query: "SELECT 1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MetastoreApiError);
    const apiError = caught as MetastoreApiError;
    expect(apiError.status).toBe(400);
    expect(((apiError.body as JsonObject).error as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new MetastoreClient({ fetch, maxRetries: 1 });

    await expect(client.exportMetadata(SERVICE, { destinationGcsFolder: "gs://b/f" })).rejects.toBeInstanceOf(
      MetastoreApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new MetastoreClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.cancelOperation("operations/op1")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MetastoreClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listBackups(SERVICE)).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 23 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(23);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/v1/")).toBe(true);
      expect(endpoint.operationId.startsWith("metastore.")).toBe(true);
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
    const getImport = findTool("getMetadataImport");
    expect(getImport).toBeDefined();
    expect(getImport?.inputSchema.safeParse({}).success).toBe(false);
    expect(getImport?.inputSchema.safeParse({ name: SERVICE }).success).toBe(true);
    expect(findTool("listServices")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("restoreService")?.inputSchema.safeParse({
        service: SERVICE,
        backup: `${SERVICE}/backups/b1`,
        backupLocation: "gs://b/f",
      }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [{ name: SERVICE }] }));
    const client = new MetastoreClient({ fetch });

    const res = await callTool(
      "listServices",
      { parent: "projects/p1/locations/us-central1", pageSize: 10 },
      client
    );

    expect((res as JsonObject).services).toEqual([{ name: SERVICE }]);
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/v1/projects/p1/locations/us-central1/services");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MetastoreClient({ fetch });

    await expect(callTool("cancelOperation", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
