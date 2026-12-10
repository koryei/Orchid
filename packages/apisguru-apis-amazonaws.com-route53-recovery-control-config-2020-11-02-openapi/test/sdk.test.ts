import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RecoveryControlConfigApiError,
  RecoveryControlConfigClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

type RecordedCall = {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
};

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

/** Narrows an MCP handler result to a JSON object for assertions. */
function asObject(value: unknown): JsonObject {
  if (typeof value !== "object" || value === null) {
    throw new Error("expected the handler to resolve to a JSON object");
  }
  return value as JsonObject;
}

const BASE = "https://route53-recovery-control-config.us-east-1.amazonaws.com";
const CLUSTER_ARN = "arn:aws:route53-recovery-control::123456789012:cluster/abc123";
const PANEL_ARN = "arn:aws:route53-recovery-control::123456789012:controlpanel/def456";

describe("RecoveryControlConfigClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/cluster")).toBe(`${BASE}/cluster`);
    expect(new RecoveryControlConfigClient({ region: "eu-west-1" }).buildUrl("/controlpanels")).toBe(
      "https://route53-recovery-control-config.eu-west-1.amazonaws.com/controlpanels"
    );
  });

  test("describeCluster GETs the templated path with the encoded ARN", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Cluster: { Name: "primary", Status: "DEPLOYED" } })
    );
    const client = new RecoveryControlConfigClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 test" },
    });

    const res = await client.describeCluster({ clusterArn: CLUSTER_ARN });

    expect((res.Cluster as JsonObject).Name).toBe("primary");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/cluster/${encodeURIComponent(CLUSTER_ARN)}`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(call.body).toBeUndefined();
  });

  test("createCluster POSTs JSON to /cluster", async () => {
    const { fetch, calls } = mockFetch(() => json({ Cluster: { ClusterArn: CLUSTER_ARN } }));
    const client = new RecoveryControlConfigClient({ fetch });

    const res = await client.createCluster({ ClusterName: "primary", Tags: { env: "prod" } });

    expect((res.Cluster as JsonObject).ClusterArn).toBe(CLUSTER_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/cluster`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ClusterName: "primary",
      Tags: { env: "prod" },
    });
  });

  test("updateControlPanel PUTs the renamed panel", async () => {
    const { fetch, calls } = mockFetch(() => json({ ControlPanel: { Name: "renamed" } }));
    const client = new RecoveryControlConfigClient({ fetch });

    const res = await client.updateControlPanel({
      ControlPanelArn: PANEL_ARN,
      ControlPanelName: "renamed",
    });

    expect((res.ControlPanel as JsonObject).Name).toBe("renamed");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/controlpanel`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ControlPanelArn: PANEL_ARN,
      ControlPanelName: "renamed",
    });
  });

  test("listControlPanels serialises query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ControlPanels: [], NextToken: "t2" }));
    const client = new RecoveryControlConfigClient({ fetch });

    const res = await client.listControlPanels({ clusterArn: CLUSTER_ARN, maxResults: 10 });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/controlpanels?clusterArn=${encodeURIComponent(CLUSTER_ARN)}&maxResults=10`
    );
  });

  test("untagResource drops the documented fragment and repeats tagKeys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryControlConfigClient({ fetch });

    await client.untagResource({ resourceArn: CLUSTER_ARN }, { tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(CLUSTER_ARN)}?tagKeys=k1&tagKeys=k2`
    );
  });

  test("tagResource POSTs the tag map to the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryControlConfigClient({ fetch });

    await client.tagResource({ resourceArn: CLUSTER_ARN }, { Tags: { team: "sre" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(CLUSTER_ARN)}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Tags: { team: "sre" } });
  });

  test("createSafetyRule POSTs the assertion rule payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ AssertionRule: { Name: "at-least-one" } }));
    const client = new RecoveryControlConfigClient({ fetch });

    const res = await client.createSafetyRule({
      AssertionRule: {
        AssertedControls: [CLUSTER_ARN],
        ControlPanelArn: PANEL_ARN,
        Name: "at-least-one",
        RuleConfig: { Inverted: false, Threshold: 1, Type: "ATLEAST" },
        WaitPeriodMs: 5000,
      },
    });

    expect((res.AssertionRule as JsonObject).Name).toBe("at-least-one");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/safetyrule`);
    expect(call.method).toBe("POST");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).AssertionRule).toBeDefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Cluster: { Status: "DEPLOYED" } });
    });
    const client = new RecoveryControlConfigClient({ fetch, maxRetries: 2 });

    const res = await client.describeCluster({ clusterArn: CLUSTER_ARN });

    expect((res.Cluster as JsonObject).Status).toBe("DEPLOYED");
    expect(calls).toHaveLength(2);
  });

  test("throws RecoveryControlConfigApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new RecoveryControlConfigClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteCluster({ clusterArn: CLUSTER_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RecoveryControlConfigApiError);
    const apiError = caught as RecoveryControlConfigApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RecoveryControlConfigClient({ fetch, maxRetries: 1 });

    await expect(client.listClusters()).rejects.toBeInstanceOf(RecoveryControlConfigApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RecoveryControlConfigClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeSafetyRule({ safetyRuleArn: CLUSTER_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RecoveryControlConfigClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.deleteRoutingControl({ routingControlArn: CLUSTER_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/cluster")).toBe(`${BASE}/cluster`);
  });

  test("rejects path traversal, CRLF and missing path parameters", () => {
    expect(() => fillPath("/cluster/{ClusterArn}", { ClusterArn: "../admin" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => fillPath("/cluster/{ClusterArn}", { ClusterArn: "a\r\nHost: x" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => fillPath("/cluster/{ClusterArn}", {})).toThrow(/Missing path parameter/);
    expect(fillPath("/cluster/{ClusterArn}", { ClusterArn: "cluster one" })).toBe(
      "/cluster/cluster%20one"
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/cluster", { a: undefined })).toBe("/cluster");
    expect(appendQuery("/cluster", { a: "1" })).toBe("/cluster?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const hashAt = endpoint.path.indexOf("#");
      const clean = hashAt < 0 ? endpoint.path : endpoint.path.slice(0, hashAt);
      const filled = clean.replace(/\{[^}]+\}/g, "id-1");
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 23 unique operations covering every spec path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(23);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(3);
    }
  });

  test("includes the fragment-suffixed untag path and the flat tag path", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("GET /tags/{ResourceArn}")).toBe(true);
    expect(keys.has("POST /tags/{ResourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{ResourceArn}#TagKeys")).toBe(true);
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
    expect(findTool("DescribeCluster")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeCluster")?.inputSchema.safeParse({ ClusterArn: CLUSTER_ARN }).success
    ).toBe(true);
    expect(
      findTool("DescribeCluster")?.inputSchema.safeParse({ ClusterArn: "cluster one" }).success
    ).toBe(false);
    expect(findTool("ListClusters")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("ListClusters")?.inputSchema.safeParse({ MaxResults: 10 }).success).toBe(true);
    expect(
      findTool("CreateCluster")?.inputSchema.safeParse({ ClusterName: "has space" }).success
    ).toBe(false);
    expect(findTool("CreateSafetyRule")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ RoutingControl: { Name: "failover" } }));
    const client = new RecoveryControlConfigClient({ fetch });

    const raw = await callTool(
      "CreateRoutingControl",
      { ClusterArn: CLUSTER_ARN, RoutingControlName: "failover" },
      client
    );
    const res = asObject(raw);

    expect((res.RoutingControl as JsonObject).Name).toBe("failover");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/routingcontrol`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ClusterArn: CLUSTER_ARN,
      RoutingControlName: "failover",
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryControlConfigClient({ fetch });

    await expect(callTool("DescribeControlPanel", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
