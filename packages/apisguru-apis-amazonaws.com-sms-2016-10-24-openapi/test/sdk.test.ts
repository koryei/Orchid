import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SmsApiError,
  SmsClient,
  TARGET_PREFIX,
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

const BASE = "https://sms.us-east-1.amazonaws.com";

describe("SmsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new SmsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://sms.eu-west-1.amazonaws.com/"
    );
  });

  test("createApp POSTs JSON with the X-Amz-Target action header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ appSummary: { appId: "app-1", name: "demo", status: "ACTIVE" } })
    );
    const client = new SmsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createApp({ name: "demo", tags: [{ key: "env", value: "prod" }] });

    expect(res.appSummary?.appId).toBe("app-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.CreateApp`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      name: "demo",
      tags: [{ key: "env", value: "prod" }],
    });
  });

  test("createReplicationJob serializes required fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ replicationJobId: "job-1" }));
    const client = new SmsClient({ fetch });

    const res = await client.createReplicationJob({
      serverId: "s-1",
      seedReplicationTime: "2024-05-01T12:00:00Z",
      frequency: 24,
      runOnce: false,
    });

    expect(res.replicationJobId).toBe("job-1");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.CreateReplicationJob`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      serverId: "s-1",
      seedReplicationTime: "2024-05-01T12:00:00Z",
      frequency: 24,
      runOnce: false,
    });
  });

  test("getConnectors forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ connectorList: [{ connectorId: "c-1", status: "HEALTHY" }], nextToken: "page-2" })
    );
    const client = new SmsClient({ fetch });

    const res = await client.getConnectors({ maxResults: 10, nextToken: "page-1" });

    expect(res.connectorList?.[0]?.connectorId).toBe("c-1");
    expect(res.nextToken).toBe("page-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?maxResults=10&nextToken=page-1`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.GetConnectors`);
  });

  test("getServers and getReplicationRuns send pagination and job identifiers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        serverList: [{ serverId: "s-1", serverType: "VIRTUAL_MACHINE" }],
        replicationRunList: [{ replicationRunId: "r-1", state: "ACTIVE" }],
      })
    );
    const client = new SmsClient({ fetch });

    await client.getServers({ maxResults: 5 });
    await client.getReplicationRuns({ replicationJobId: "job-1", nextToken: "n-1" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/?maxResults=5`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/?nextToken=n-1`);
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({
      replicationJobId: "job-1",
      nextToken: "n-1",
    });
  });

  test("deleteApp sends the body and returns an empty object", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsClient({ fetch });

    const res = await client.deleteApp({ appId: "app-1", forceTerminateApp: true });

    expect(res).toEqual({});
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      appId: "app-1",
      forceTerminateApp: true,
    });
  });

  test("startOnDemandReplicationRun returns the new replication run id", async () => {
    const { fetch, calls } = mockFetch(() => json({ replicationRunId: "run-9" }));
    const client = new SmsClient({ fetch });

    const res = await client.startOnDemandReplicationRun({
      replicationJobId: "job-1",
      description: "manual",
    });

    expect(res.replicationRunId).toBe("run-9");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.StartOnDemandReplicationRun`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ apps: [{ appId: "app-1" }] });
    });
    const client = new SmsClient({ fetch, maxRetries: 2 });

    const res = await client.listApps();

    expect(res.apps?.[0]?.appId).toBe("app-1");
    expect(calls).toHaveLength(2);
  });

  test("throws SmsApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterException", message: "bad request" }, 480)
    );
    const client = new SmsClient({ fetch });

    let caught: unknown;
    try {
      await client.getApp({ appId: "app-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SmsApiError);
    const apiError = caught as SmsApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SmsClient({ fetch, maxRetries: 1 });

    await expect(client.getConnectors()).rejects.toBeInstanceOf(SmsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SmsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getServers()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("url helpers", () => {
  test("buildPath drops fragments, expands parameters and appends query values", () => {
    expect(buildPath("/#X-Amz-Target=Op", {}, { maxResults: 10 })).toBe("/?maxResults=10");
    expect(buildPath("/servers/{serverId}", { serverId: "a b" })).toBe("/servers/a%20b");
    expect(buildPath("/", {}, { nextToken: undefined })).toBe("/");
  });

  test("expandPath encodes values and rejects traversal or separators", () => {
    expect(expandPath("/servers/{serverId}", { serverId: "s-1" })).toBe("/servers/s-1");
    expect(() => expandPath("/servers/{serverId}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/servers/{serverId}", { serverId: ".." })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/servers/{serverId}", { serverId: "a/b" })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/servers/{serverId}", { serverId: "a\r\nb" })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/", { a: undefined })).toBe("/");
    expect(appendQuery("/", { a: false })).toBe("/?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin keeps the request on the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com")).toThrow(/foreign origin/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all 35 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(35);
    expect(keys.has(`POST /#X-Amz-Target=${TARGET_PREFIX}.CreateApp`)).toBe(true);
    expect(keys.has(`POST /#X-Amz-Target=${TARGET_PREFIX}.UpdateReplicationJob`)).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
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
    expect(findTool("DeleteReplicationJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeleteReplicationJob")?.inputSchema.safeParse({ replicationJobId: "j-1" }).success
    ).toBe(true);
    expect(findTool("GetAppValidationOutput")?.inputSchema.safeParse({ appId: "nope" }).success).toBe(
      false
    );
    expect(
      findTool("GetAppValidationOutput")?.inputSchema.safeParse({ appId: "app-0123456789abcdef0" })
        .success
    ).toBe(true);
    expect(findTool("CreateReplicationJob")?.inputSchema.safeParse({ serverId: "s-1" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ replicationJobList: [{ replicationJobId: "job-1", state: "ACTIVE" }] })
    );
    const client = new SmsClient({ fetch });

    const res = await callTool("GetReplicationJobs", { maxResults: 5 }, client);

    const list = (res as { replicationJobList?: Array<{ replicationJobId?: string }> })
      .replicationJobList;
    expect(list?.[0]?.replicationJobId).toBe("job-1");
    expect(callAt(calls, 0).url).toBe(`${BASE}/?maxResults=5`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsClient({ fetch });

    await expect(callTool("DeleteReplicationJob", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
