import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ReplicaPoolApiError,
  ReplicaPoolClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://www.googleapis.com/replicapool/v1beta1/projects";
const PROJECT = "my-project";
const ZONE = "us-central1-a";
const POOL = "my-pool";
const REPLICA = "my-pool-abc1";

describe("ReplicaPoolClient", () => {
  test("defaults to the documented base URL and prefixes every path", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/x/y")).toBe(`${BASE}/x/y`);
    expect(new ReplicaPoolClient({ baseUrl: `${BASE}/` }).buildUrl("/z")).toBe(`${BASE}/z`);
  });

  test("listPools issues a GET with maxResults and pageToken in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nextPageToken: "n2", resources: [{ name: POOL }] })
    );
    const client = new ReplicaPoolClient({ fetch, apiKey: "k-123" });

    const res = await client.listPools({
      projectName: PROJECT,
      zone: ZONE,
      maxResults: 10,
      pageToken: "n1",
    });

    expect(res.nextPageToken).toBe("n2");
    expect(res.resources?.[0]?.name).toBe(POOL);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe(`/replicapool/v1beta1/projects/${PROJECT}/zones/${ZONE}/pools`);
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("n1");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(call.body).toBeUndefined();
  });

  test("insertPool POSTs the pool as JSON with an auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POOL, initialNumReplicas: 2 }));
    const client = new ReplicaPoolClient({ fetch, accessToken: "token-abc" });

    const res = await client.insertPool({
      projectName: PROJECT,
      zone: ZONE,
      body: { name: POOL, initialNumReplicas: 2 },
    });

    expect(res.initialNumReplicas).toBe(2);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("Bearer token-abc");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe(POOL);
  });

  test("getPool fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POOL, selfLink: "link" }));
    const client = new ReplicaPoolClient({ fetch });

    const res = await client.getPool({ projectName: PROJECT, zone: ZONE, poolName: POOL });

    expect(res.selfLink).toBe("link");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}`);
  });

  test("deletePool POSTs an optional body and resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ReplicaPoolClient({ fetch });

    const res = await client.deletePool({
      projectName: PROJECT,
      zone: ZONE,
      poolName: POOL,
      body: { abandonInstances: ["inst-1"] },
    });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.abandonInstances).toEqual(["inst-1"]);
  });

  test("listReplicas and getReplica hit the replica collection paths", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.endsWith("/replicas")
        ? json({ resources: [{ name: REPLICA }] })
        : json({ name: REPLICA, status: { state: "RUNNING" } })
    );
    const client = new ReplicaPoolClient({ fetch });

    const list = await client.listReplicas({
      projectName: PROJECT,
      zone: ZONE,
      poolName: POOL,
    });
    const one = await client.getReplica({
      projectName: PROJECT,
      zone: ZONE,
      poolName: POOL,
      replicaName: REPLICA,
    });

    expect(list.resources?.[0]?.name).toBe(REPLICA);
    expect(one.status?.state).toBe("RUNNING");
    expect(callAt(calls, 0).url).toBe(`${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}/replicas`);
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}/replicas/${REPLICA}`
    );
  });

  test("deleteReplica posts a body while restartReplica posts none", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: REPLICA }));
    const client = new ReplicaPoolClient({ fetch });

    await client.deleteReplica({
      projectName: PROJECT,
      zone: ZONE,
      poolName: POOL,
      replicaName: REPLICA,
      body: { abandonInstance: true },
    });
    await client.restartReplica({
      projectName: PROJECT,
      zone: ZONE,
      poolName: POOL,
      replicaName: REPLICA,
    });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}/replicas/${REPLICA}`
    );
    expect(callAt(calls, 0).body).toBe('{"abandonInstance":true}');
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}/replicas/${REPLICA}/restart`
    );
    expect(callAt(calls, 1).body).toBeUndefined();
  });

  test("resizePool passes numReplicas as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POOL, currentNumReplicas: 5 }));
    const client = new ReplicaPoolClient({ fetch });

    const res = await client.resizePool({
      projectName: PROJECT,
      zone: ZONE,
      poolName: POOL,
      numReplicas: 5,
    });

    expect(res.currentNumReplicas).toBe(5);
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/replicapool/v1beta1/projects/${PROJECT}/zones/${ZONE}/pools/${POOL}/resize`);
    expect(url.searchParams.get("numReplicas")).toBe("5");
  });

  test("updateTemplate posts the template body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ReplicaPoolClient({ fetch });

    await client.updateTemplate({
      projectName: PROJECT,
      zone: ZONE,
      poolName: POOL,
      body: { version: "v2", vmParams: { machineType: "n1-standard-1" } },
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}/updateTemplate`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.version).toBe("v2");
  });

  test("retries a 429 honouring Retry-After, then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ name: POOL });
    });
    const client = new ReplicaPoolClient({ fetch, maxRetries: 2 });

    const res = await client.getPool({ projectName: PROJECT, zone: ZONE, poolName: POOL });

    expect(res.name).toBe(POOL);
    expect(calls).toHaveLength(2);
  });

  test("throws ReplicaPoolApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 403, message: "denied", status: "PERMISSION_DENIED" } }, 403)
    );
    const client = new ReplicaPoolClient({ fetch });

    let caught: unknown;
    try {
      await client.getReplica({
        projectName: PROJECT,
        zone: ZONE,
        poolName: POOL,
        replicaName: REPLICA,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ReplicaPoolApiError);
    const apiError = caught as ReplicaPoolApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error?: { message?: string } }).error?.message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("gives up on a persistent 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ReplicaPoolClient({ fetch, maxRetries: 1 });

    await expect(
      client.resizePool({ projectName: PROJECT, zone: ZONE, poolName: POOL, numReplicas: 1 })
    ).rejects.toBeInstanceOf(ReplicaPoolApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the per-request timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ReplicaPoolClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.getPool({ projectName: PROJECT, zone: ZONE, poolName: POOL })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ReplicaPoolClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.insertPool({ projectName: PROJECT, zone: ZONE, body: { name: POOL } })
    ).rejects.toThrow();
  });

  test("percent-encodes path parameters so they cannot traverse", () => {
    expect(fillPath("/p/{name}/z", { name: "a b" })).toBe("/p/a%20b/z");
    expect(fillPath("/p/{name}", { name: "../evil" })).toBe("/p/..%2Fevil");
    expect(() => fillPath("/p/{name}", {})).toThrow(/Missing path parameter/);
  });

  test("refuses to resolve a path that escapes the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/pools")).toBe(`${BASE}/pools`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("every declared endpoint path is dispatchable under the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe("https://www.googleapis.com");
      expect(url.pathname.startsWith("/replicapool/v1beta1/projects/")).toBe(true);
    }
  });
});

describe("appendQuery", () => {
  test("drops empty values and preserves fragments", () => {
    expect(appendQuery("/pools", { a: undefined })).toBe("/pools");
    expect(appendQuery("/pools", { a: "1" })).toBe("/pools?a=1");
    expect(appendQuery("/pools", { a: true, b: 0 })).toBe("/pools?a=true&b=0");
    expect(appendQuery("/p?x=0#frag", { a: "1" })).toBe("/p?x=0&a=1#frag");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 10 unique operations covering pools and replicas", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(10);
    const operations = SDK_ENDPOINTS.map((e) => e.operationId).sort();
    expect(operations).toEqual([
      "replicapool.pools.delete",
      "replicapool.pools.get",
      "replicapool.pools.insert",
      "replicapool.pools.list",
      "replicapool.pools.resize",
      "replicapool.pools.updatetemplate",
      "replicapool.replicas.delete",
      "replicapool.replicas.get",
      "replicapool.replicas.list",
      "replicapool.replicas.restart",
    ]);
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

  test("input schemas accept valid payloads and reject invalid ones", () => {
    const base = { projectName: PROJECT, zone: ZONE, poolName: POOL };
    expect(findTool("replicapool_pools_get")?.inputSchema.safeParse(base).success).toBe(true);
    expect(findTool("replicapool_pools_get")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("replicapool_pools_get")?.inputSchema.safeParse({ ...base, projectName: "Bad Name" })
        .success
    ).toBe(false);
    expect(
      findTool("replicapool_pools_list")?.inputSchema.safeParse({
        projectName: PROJECT,
        zone: ZONE,
        maxResults: 5000,
      }).success
    ).toBe(false);
    expect(
      findTool("replicapool_pools_insert")?.inputSchema.safeParse({
        projectName: PROJECT,
        zone: ZONE,
        body: { initialNumReplicas: -1 },
      }).success
    ).toBe(false);
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POOL, selfLink: "self" }));
    const client = new ReplicaPoolClient({ fetch });

    const res = await callTool(
      "replicapool_pools_get",
      { projectName: PROJECT, zone: ZONE, poolName: POOL },
      client
    );

    expect((res as { selfLink?: string }).selfLink).toBe("self");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/${PROJECT}/zones/${ZONE}/pools/${POOL}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ReplicaPoolClient({ fetch });

    await expect(callTool("replicapool_pools_resize", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
