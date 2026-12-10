import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DocDbElasticApiError,
  DocDbElasticClient,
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://docdb-elastic.us-east-1.amazonaws.com";
const CLUSTER_ARN = "arn:aws:docdb-elastic:us-east-1:123456789012:cluster/abc123";
const SNAPSHOT_ARN = "arn:aws:docdb-elastic:us-east-1:123456789012:snapshot/snap-1";

describe("DocDbElasticClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/clusters")).toBe(`${BASE}/clusters`);
    expect(new DocDbElasticClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://docdb-elastic.eu-west-1.amazonaws.com/"
    );
  });

  test("createCluster POSTs JSON and returns the created cluster", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { clusterArn: CLUSTER_ARN, status: "CREATING" } })
    );
    const client = new DocDbElasticClient({ fetch, headers: { Authorization: "AWS4-HMAC" } });

    const res = await client.createCluster({
      adminUserName: "admin",
      adminUserPassword: "supersecret1",
      authType: "PLAIN_TEXT",
      clusterName: "my-cluster",
      shardCapacity: 2,
      shardCount: 1,
      tags: { env: "test" },
    });

    expect(res.cluster?.clusterArn).toBe(CLUSTER_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/cluster`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("DocDBElastic.CreateCluster");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.clusterName).toBe("my-cluster");
    expect(sent.shardCapacity).toBe(2);
  });

  test("getCluster interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { clusterArn: CLUSTER_ARN, status: "ACTIVE" } })
    );
    const client = new DocDbElasticClient({ fetch });

    const res = await client.getCluster(CLUSTER_ARN);

    expect(res.cluster?.status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/cluster/${encodeURIComponent(CLUSTER_ARN)}`);
    expect(call.body).toBeUndefined();
  });

  test("updateCluster PUTs the body to the cluster path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { clusterArn: CLUSTER_ARN, shardCount: 4 } })
    );
    const client = new DocDbElasticClient({ fetch });

    const res = await client.updateCluster(CLUSTER_ARN, { shardCount: 4 });

    expect(res.cluster?.shardCount).toBe(4);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/cluster/${encodeURIComponent(CLUSTER_ARN)}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).shardCount).toBe(4);
  });

  test("deleteCluster issues a DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { clusterArn: CLUSTER_ARN, status: "DELETING" } })
    );
    const client = new DocDbElasticClient({ fetch });

    const res = await client.deleteCluster(CLUSTER_ARN);

    expect(res.cluster?.status).toBe("DELETING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.body).toBeUndefined();
  });

  test("listClusters keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ clusters: [{ clusterArn: CLUSTER_ARN, status: "ACTIVE" }], nextToken: "t2" })
    );
    const client = new DocDbElasticClient({ fetch });

    const res = await client.listClusters({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.clusters?.[0]?.status).toBe("ACTIVE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/clusters?maxResults=5&nextToken=t1`);
  });

  test("listClusterSnapshots filters by clusterArn", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ snapshots: [{ snapshotArn: SNAPSHOT_ARN, status: "ACTIVE" }] })
    );
    const client = new DocDbElasticClient({ fetch });

    const res = await client.listClusterSnapshots({ clusterArn: CLUSTER_ARN, maxResults: 20 });

    expect(res.snapshots?.[0]?.snapshotArn).toBe(SNAPSHOT_ARN);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/cluster-snapshots?clusterArn=${encodeURIComponent(CLUSTER_ARN)}&maxResults=20`
    );
  });

  test("untagResource repeats tagKeys in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DocDbElasticClient({ fetch });

    await client.untagResource(CLUSTER_ARN, ["env", "team"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(CLUSTER_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("tagResource POSTs tags to the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DocDbElasticClient({ fetch });

    await client.tagResource(CLUSTER_ARN, { tags: { env: "prod" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(CLUSTER_ARN)}`);
    expect((JSON.parse(call.body ?? "{}") as { tags: Record<string, string> }).tags.env).toBe("prod");
  });

  test("restoreClusterFromSnapshot POSTs to the restore path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { clusterName: "restored", status: "CREATING" } })
    );
    const client = new DocDbElasticClient({ fetch });

    const res = await client.restoreClusterFromSnapshot(SNAPSHOT_ARN, { clusterName: "restored" });

    expect(res.cluster?.clusterName).toBe("restored");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/cluster-snapshot/${encodeURIComponent(SNAPSHOT_ARN)}/restore`
    );
    expect(call.method).toBe("POST");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { env: "prod" } });
    });
    const client = new DocDbElasticClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource(CLUSTER_ARN);

    expect(res.tags?.env).toBe("prod");
    expect(calls).toHaveLength(2);
  });

  test("throws DocDbElasticApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "throttled" }, 480)
    );
    const client = new DocDbElasticClient({ fetch });

    let caught: unknown;
    try {
      await client.getClusterSnapshot(SNAPSHOT_ARN);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DocDbElasticApiError);
    const apiError = caught as DocDbElasticApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("throttled");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DocDbElasticClient({ fetch, maxRetries: 1 });

    await expect(client.deleteClusterSnapshot(SNAPSHOT_ARN)).rejects.toBeInstanceOf(
      DocDbElasticApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DocDbElasticClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listClusters()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DocDbElasticClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.createCluster({
        adminUserName: "admin",
        adminUserPassword: "supersecret1",
        authType: "PLAIN_TEXT",
        clusterName: "c",
        shardCapacity: 2,
        shardCount: 1,
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/clusters")).toBe(`${BASE}/clusters`);
  });

  test("every endpoint template is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = fillPath(endpoint.path, {
        clusterArn: CLUSTER_ARN,
        snapshotArn: SNAPSHOT_ARN,
        resourceArn: CLUSTER_ARN,
      }).replace(/#tagKeys$/, "");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery drops undefined values and preserves fragments", () => {
    expect(appendQuery("/clusters", { a: undefined })).toBe("/clusters");
    expect(appendQuery("/clusters", { a: "1" })).toBe("/clusters?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { tags: ["a", "b"] })).toBe("/p?tags=a&tags=b");
  });

  test("fillPath encodes values and leaves unknown placeholders intact", () => {
    expect(fillPath("/cluster/{clusterArn}", { clusterArn: "a/b" })).toBe("/cluster/a%2Fb");
    expect(fillPath("/cluster/{missing}", {})).toBe("/cluster/{missing}");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 13 unique operations covering every spec method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    expect(keys.has("POST /cluster")).toBe(true);
    expect(keys.has("DELETE /cluster/{clusterArn}")).toBe(true);
    expect(keys.has("GET /cluster/{clusterArn}")).toBe(true);
    expect(keys.has("PUT /cluster/{clusterArn}")).toBe(true);
    expect(keys.has("DELETE /cluster-snapshot/{snapshotArn}")).toBe(true);
    expect(keys.has("GET /cluster-snapshot/{snapshotArn}")).toBe(true);
    expect(keys.has("POST /cluster-snapshot/{snapshotArn}/restore")).toBe(true);
    expect(keys.has("GET /cluster-snapshots")).toBe(true);
    expect(keys.has("GET /clusters")).toBe(true);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("POST /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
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
    expect(findTool("GetCluster")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetCluster")?.inputSchema.safeParse({ clusterArn: CLUSTER_ARN }).success
    ).toBe(true);
    expect(
      findTool("CreateCluster")?.inputSchema.safeParse({
        adminUserName: "admin",
        adminUserPassword: "short",
        authType: "PLAIN_TEXT",
        clusterName: "c",
        shardCapacity: 2,
        shardCount: 1,
      }).success
    ).toBe(false);
    expect(findTool("ListClusters")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { clusterArn: CLUSTER_ARN, status: "ACTIVE" } })
    );
    const client = new DocDbElasticClient({ fetch });

    const res = await callTool("GetCluster", { clusterArn: CLUSTER_ARN }, client);

    expect((res as { cluster?: { status?: string } }).cluster?.status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/cluster/${encodeURIComponent(CLUSTER_ARN)}`);
    expect(call.method).toBe("GET");
  });

  test("UpdateCluster handler strips the path parameter from the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ cluster: { shardCount: 3 } }));
    const client = new DocDbElasticClient({ fetch });

    await callTool("UpdateCluster", { clusterArn: CLUSTER_ARN, shardCount: 3 }, client);

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.shardCount).toBe(3);
    expect(sent.clusterArn).toBeUndefined();
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DocDbElasticClient({ fetch });

    await expect(callTool("GetClusterSnapshot", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
