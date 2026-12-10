import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MigrationCenterApiError,
  MigrationCenterClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
  type OperationId,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://migrationcenter.googleapis.com";

describe("MigrationCenterClient", () => {
  test("defaults to the documented base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v1alpha1/projects/p/locations/l/sources")).toBe(
      `${BASE}/v1alpha1/projects/p/locations/l/sources`
    );
  });

  test("lists assets with query parameters and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ assets: [{ name: "a1" }] }));
    const client = new MigrationCenterClient({ fetch, accessToken: "token-1" });

    const res = await client.call("migrationcenter.projects.locations.assets.list", {
      parent: "projects/p/locations/us-central1",
      query: { pageSize: 10, showHidden: true, view: "ASSET_VIEW_FULL" },
    });

    expect(res.assets).toEqual([{ name: "a1" }]);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1alpha1/projects/p/locations/us-central1/assets");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("showHidden")).toBe("true");
    expect(url.searchParams.get("view")).toBe("ASSET_VIEW_FULL");
  });

  test("encodes path parameters and sends JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = new MigrationCenterClient({ fetch });

    const res = await client.call("migrationcenter.projects.locations.groups.addAssets", {
      group: "projects/p/locations/us-central1/groups/g 1",
      body: { assets: { assetIds: ["a1", "a2"] }, allowExisting: true },
    });

    expect(res.name).toBe("operations/1");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/v1alpha1/projects/p/locations/us-central1/groups/g%201:addAssets`
    );
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.allowExisting).toBe(true);
  });

  test("rejects path traversal segments in path parameters", async () => {
    const client = new MigrationCenterClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("migrationcenter.projects.locations.sources.delete", {
        name: "projects/p/../../etc/passwd",
      })
    ).rejects.toThrow(/dot segments/);
  });

  test("appends the api key as a query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new MigrationCenterClient({ fetch, apiKey: "key-1" });

    await client.call("migrationcenter.projects.locations.list", {
      name: "projects/p",
      query: { pageSize: 5 },
    });

    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.searchParams.get("key")).toBe("key-1");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("retries on 429 honouring Retry-After then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ groups: [] });
    });
    const client = new MigrationCenterClient({ fetch, maxRetries: 2 });

    const res = await client.call("migrationcenter.projects.locations.groups.list", {
      parent: "projects/p/locations/us-central1",
    });

    expect(res.groups).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws MigrationCenterApiError with parsed body on 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 404, message: "Source not found" } }, 404)
    );
    const client = new MigrationCenterClient({ fetch });

    let caught: unknown;
    try {
      await client.call("migrationcenter.projects.locations.sources.delete", {
        name: "projects/p/locations/l/sources/s",
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MigrationCenterApiError);
    const apiError = caught as MigrationCenterApiError;
    expect(apiError.status).toBe(404);
    const body = apiError.body as { error: { message: string } };
    expect(body.error.message).toBe("Source not found");
    expect(calls).toHaveLength(1);
    expect((calls[0] as RecordedCall).method).toBe("DELETE");
  });

  test("gives up after maxRetries on persistent 503", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MigrationCenterClient({ fetch, maxRetries: 1 });

    await expect(
      client.call("migrationcenter.projects.locations.importJobs.run", {
        name: "projects/p/locations/l/importJobs/j",
      })
    ).rejects.toBeInstanceOf(MigrationCenterApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when an external signal fires", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MigrationCenterClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.call("migrationcenter.projects.locations.preferenceSets.list", {
        parent: "projects/p/locations/l",
      })
    ).rejects.toThrow();
  });

  test("rejects unknown operations", async () => {
    const client = new MigrationCenterClient({ fetch: mockFetch(() => json({})).fetch });
    const bogus = "migrationcenter.projects.locations.nope" as OperationId;
    await expect(client.call(bogus, { parent: "x" })).rejects.toThrow(/Unknown operation/);
  });

  test("rejects a call missing its required path parameter", async () => {
    const client = new MigrationCenterClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("migrationcenter.projects.locations.groups.list", {
        parent: "",
      })
    ).rejects.toThrow(/Missing required path parameter: parent/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 30 unique operations covering every spec path/method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(30);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/v1alpha1/")).toBe(true);
      expect(endpoint.operationId.startsWith("migrationcenter.")).toBe(true);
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
    const listAssets = findTool("migrationcenter.projects.locations.assets.list");
    expect(listAssets).toBeDefined();
    expect(listAssets?.inputSchema.safeParse({}).success).toBe(false);
    expect(listAssets?.inputSchema.safeParse({ parent: "p" }).success).toBe(true);
    expect(listAssets?.inputSchema.safeParse({ parent: "p", unknownField: 1 }).success).toBe(false);
    expect(
      findTool(
        "migrationcenter.projects.locations.assets.reportAssetFrames"
      )?.inputSchema.safeParse({ parent: "p" }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [{ name: "s1" }] }));
    const client = new MigrationCenterClient({ fetch });

    const res = await callTool(
      "migrationcenter.projects.locations.sources.create",
      {
        parent: "projects/p/locations/l",
        sourceId: "s1",
        source: { displayName: "Source one", type: "SOURCE_TYPE_UPLOAD" },
      },
      client
    );

    expect((res as JsonObject).sources).toBeDefined();
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v1alpha1/projects/p/locations/l/sources");
    expect(url.searchParams.get("sourceId")).toBe("s1");
    expect(call.body).toBeDefined();
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationCenterClient({ fetch });

    await expect(
      callTool("migrationcenter.projects.locations.groups.list", {}, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
