import { describe, expect, test } from "bun:test";
import {
  AssuredWorkloadsApiError,
  AssuredWorkloadsClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  buildQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
  type JsonObject,
  type Workload,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOL_NAMES, callTool, findTool, listTools } from "../src/mcp";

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

const BASE = "https://assuredworkloads.googleapis.com";
const WORKLOAD = "organizations/123/locations/us-east1/workloads/aw-1";
const VIOLATION = `${WORKLOAD}/violations/v-1`;

describe("AssuredWorkloadsClient", () => {
  test("defaults to the documented base URL and expands path templates", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v1beta1/organizations/123/locations/us-east1/workloads")).toBe(
      `${BASE}/v1beta1/organizations/123/locations/us-east1/workloads`
    );
    expect(expandPath("/v1beta1/{name}", { name: WORKLOAD })).toBe(
      `/v1beta1/organizations%2F123%2Flocations%2Fus-east1%2Fworkloads%2Faw-1`
    );
    expect(() => expandPath("/v1beta1/{name}", { name: "" })).toThrow(/Missing required path/);
  });

  test("buildQuery serializes arrays repeatedly and drops empty values", () => {
    expect(buildQuery(undefined)).toBe("");
    expect(buildQuery({ a: undefined, b: "" })).toBe("");
    expect(buildQuery({ assetTypes: ["x", "y"], pageSize: 5, prettyPrint: true })).toBe(
      "?assetTypes=x&assetTypes=y&pageSize=5&prettyPrint=true"
    );
  });

  test("deleteWorkload issues a DELETE with the etag in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AssuredWorkloadsClient({ fetch, accessToken: "tok" });

    const res = await client.deleteWorkload({ name: WORKLOAD, etag: "abc" });

    expect(res).toEqual({});
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/v1beta1/organizations%2F123%2Flocations%2Fus-east1%2Fworkloads%2Faw-1?etag=abc`
    );
    expect(call.headers.get("Authorization")).toBe("Bearer tok");
    expect(call.body).toBeUndefined();
  });

  test("getViolation performs a GET and parses the violation payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: VIOLATION, state: "UNRESOLVED", category: "Location" })
    );
    const client = new AssuredWorkloadsClient({ fetch, apiKey: "key-1" });

    const res = await client.getViolation({ name: VIOLATION });

    expect(res.state).toBe("UNRESOLVED");
    expect(res.category).toBe("Location");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Goog-Api-Key")).toBe("key-1");
    expect(call.url).toBe(
      `${BASE}/v1beta1/organizations%2F123%2Flocations%2Fus-east1%2Fworkloads%2Faw-1%2Fviolations%2Fv-1`
    );
  });

  test("patchWorkload sends a JSON body with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WORKLOAD, displayName: "Renamed" }));
    const client = new AssuredWorkloadsClient({ fetch });

    const body: Workload = { displayName: "Renamed", labels: { team: "platform" } };
    const res = await client.patchWorkload({ name: WORKLOAD, updateMask: "displayName" }, body);

    expect(res.displayName).toBe("Renamed");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.url).toContain("?updateMask=displayName");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      displayName: "Renamed",
      labels: { team: "platform" },
    });
  });

  test("listOperations paginates with filter, pageSize and pageToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [{ name: "op-1" }] }));
    const client = new AssuredWorkloadsClient({ fetch });

    const res = await client.listOperations({
      name: WORKLOAD,
      filter: "done=true",
      pageSize: 10,
      pageToken: "tok",
    });

    expect(res.operations?.[0]?.name).toBe("op-1");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname.endsWith("/operations")).toBe(true);
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("acknowledgeViolation POSTs the justification body to the :acknowledge verb", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AssuredWorkloadsClient({ fetch });

    await client.acknowledgeViolation(
      { name: VIOLATION },
      { comment: "Accepted risk", acknowledgeType: "SINGLE_VIOLATION" }
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url.endsWith(":acknowledge")).toBe(true);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      comment: "Accepted risk",
      acknowledgeType: "SINGLE_VIOLATION",
    });
  });

  test("enableResourceMonitoring POSTs with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AssuredWorkloadsClient({ fetch });

    await client.enableResourceMonitoring({ name: WORKLOAD });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url.endsWith(":enableResourceMonitoring")).toBe(true);
    expect(call.body).toBeUndefined();
  });

  test("restrictAllowedResources sends the restriction type", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AssuredWorkloadsClient({ fetch });

    await client.restrictAllowedResources(
      { name: WORKLOAD },
      { restrictionType: "ALLOW_COMPLIANT_RESOURCES" }
    );

    const call = callAt(calls, 0);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      restrictionType: "ALLOW_COMPLIANT_RESOURCES",
    });
  });

  test("listViolations forwards the interval window parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ violations: [], nextPageToken: "" }));
    const client = new AssuredWorkloadsClient({ fetch });

    await client.listViolations({
      parent: WORKLOAD,
      "interval.startTime": "2024-01-01T00:00:00Z",
      "interval.endTime": "2024-01-02T00:00:00Z",
      pageSize: 3,
    });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname.endsWith("/violations")).toBe(true);
    expect(url.searchParams.get("interval.startTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("interval.endTime")).toBe("2024-01-02T00:00:00Z");
    expect(url.searchParams.get("pageSize")).toBe("3");
  });

  test("listWorkloads and createWorkload hit the same collection path", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "POST" ? json({ name: "operations/op-1", done: false }) : json({ workloads: [] })
    );
    const client = new AssuredWorkloadsClient({ fetch });

    await client.listWorkloads({ parent: "organizations/123/locations/us-east1" });
    await client.createWorkload(
      { parent: "organizations/123/locations/us-east1", externalId: "ext-1" },
      { displayName: "My Workload", complianceRegime: "IL4" }
    );

    expect(callAt(calls, 0).method).toBe("GET");
    const post = callAt(calls, 1);
    expect(post.method).toBe("POST");
    expect(new URL(post.url).searchParams.get("externalId")).toBe("ext-1");
    expect(JSON.parse(post.body ?? "{}") as JsonObject).toEqual({
      displayName: "My Workload",
      complianceRegime: "IL4",
    });
  });

  test("analyzeWorkloadMove repeats assetTypes query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ assetMoveAnalyses: [] }));
    const client = new AssuredWorkloadsClient({ fetch });

    await client.analyzeWorkloadMove({
      target: WORKLOAD,
      assetTypes: ["compute.googleapis.com/Instance", "storage.googleapis.com/Bucket"],
      project: "projects/951040570662",
    });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname.endsWith(":analyzeWorkloadMove")).toBe(true);
    expect(url.searchParams.getAll("assetTypes")).toEqual([
      "compute.googleapis.com/Instance",
      "storage.googleapis.com/Bucket",
    ]);
    expect(url.searchParams.get("project")).toBe("projects/951040570662");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("rate limited", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ workloads: [{ name: WORKLOAD }] });
    });
    const client = new AssuredWorkloadsClient({ fetch, maxRetries: 2 });

    const res = await client.listWorkloads({ parent: "organizations/123/locations/us-east1" });

    expect(res.workloads?.[0]?.name).toBe(WORKLOAD);
    expect(calls).toHaveLength(2);
  });

  test("throws AssuredWorkloadsApiError with the parsed error body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 400, message: "bad name", status: "INVALID_ARGUMENT" } }, 400)
    );
    const client = new AssuredWorkloadsClient({ fetch });

    let caught: unknown;
    try {
      await client.getViolation({ name: VIOLATION });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AssuredWorkloadsApiError);
    const apiError = caught as AssuredWorkloadsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe(400);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("bad name");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AssuredWorkloadsClient({ fetch, maxRetries: 1 });

    await expect(client.getViolation({ name: VIOLATION })).rejects.toBeInstanceOf(
      AssuredWorkloadsApiError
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
    const client = new AssuredWorkloadsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getViolation({ name: VIOLATION })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AssuredWorkloadsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listWorkloads({ parent: "organizations/1/locations/x" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v1beta1/organizations/1")).toBe(
      `${BASE}/v1beta1/organizations/1`
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all 11 documented operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(OPERATION_IDS).toHaveLength(11);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(11);
    expect(keys).toContain("DELETE /v1beta1/{name}");
    expect(keys).toContain("GET /v1beta1/{name}");
    expect(keys).toContain("PATCH /v1beta1/{name}");
    expect(keys).toContain("GET /v1beta1/{name}/operations");
    expect(keys).toContain("POST /v1beta1/{name}:acknowledge");
    expect(keys).toContain("POST /v1beta1/{name}:enableResourceMonitoring");
    expect(keys).toContain("POST /v1beta1/{name}:restrictAllowedResources");
    expect(keys).toContain("GET /v1beta1/{parent}/violations");
    expect(keys).toContain("GET /v1beta1/{parent}/workloads");
    expect(keys).toContain("POST /v1beta1/{parent}/workloads");
    expect(keys).toContain("GET /v1beta1/{target}:analyzeWorkloadMove");
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOL_NAMES).toHaveLength(SDK_ENDPOINTS.length);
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
    expect(findTool("getViolation")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getViolation")?.inputSchema.safeParse({ name: VIOLATION }).success).toBe(true);
    expect(findTool("listWorkloads")?.inputSchema.safeParse({ parent: "p", pageSize: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("acknowledgeViolation")?.inputSchema.safeParse({ name: VIOLATION, body: {} }).success
    ).toBe(false);
    expect(
      findTool("restrictAllowedResources")?.inputSchema.safeParse({
        name: WORKLOAD,
        body: { restrictionType: "NOPE" },
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ workloads: [{ name: WORKLOAD }] }));
    const client = new AssuredWorkloadsClient({ fetch });

    const res = await callTool("listWorkloads", { parent: "organizations/123/locations/us-east1", pageSize: 2 }, client);

    const workloads = (res as { workloads?: Array<{ name?: string }> }).workloads ?? [];
    expect(workloads[0]?.name).toBe(WORKLOAD);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("pageSize")).toBe("2");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AssuredWorkloadsClient({ fetch });

    await expect(callTool("deleteWorkload", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
