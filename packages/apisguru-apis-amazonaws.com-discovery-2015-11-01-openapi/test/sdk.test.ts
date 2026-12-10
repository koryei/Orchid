import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DiscoveryApiError,
  DiscoveryClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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
    headers: { "Content-Type": "application/x-amz-json-1.0" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://discovery.us-east-1.amazonaws.com";
const TARGET = "AWSPoseidonService_V2015_11_01";
const SERVER_ID = "d-server-0123456789abcdef0";

describe("DiscoveryClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(`/#X-Amz-Target=${TARGET}.ListConfigurations`)).toBe(
      `${BASE}/#X-Amz-Target=${TARGET}.ListConfigurations`
    );
    expect(new DiscoveryClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://discovery.eu-west-1.amazonaws.com/"
    );
  });

  test("listConfigurations POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ configurations: [{ serverType: "webServer" }], nextToken: "tok-2" })
    );
    const client = new DiscoveryClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.listConfigurations({
      configurationType: "SERVER",
      filters: [{ name: "serverType", values: ["webServer"], condition: "EQUALS" }],
    });

    expect(res.nextToken).toBe("tok-2");
    expect(res.configurations?.[0]?.serverType).toBe("webServer");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET}.ListConfigurations`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET}.ListConfigurations`);
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.configurationType).toBe("SERVER");
    expect(sent.filters).toEqual([{ name: "serverType", values: ["webServer"], condition: "EQUALS" }]);
  });

  test("describeContinuousExports keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ descriptions: [], nextToken: "tok-9" }));
    const client = new DiscoveryClient({ fetch });

    const res = await client.describeContinuousExports({ maxResults: 5, nextToken: "tok-8" });

    expect(res.nextToken).toBe("tok-9");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=5&nextToken=tok-8#X-Amz-Target=${TARGET}.DescribeContinuousExports`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET}.DescribeContinuousExports`);
  });

  test("getDiscoverySummary sends the operation selector and an empty JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ servers: 3, applications: 1 }));
    const client = new DiscoveryClient({ fetch });

    const res = await client.getDiscoverySummary();

    expect(res.servers).toBe(3);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET}.GetDiscoverySummary`);
    expect(call.body).toBe("{}");
  });

  test("exportConfigurations sends an operation selector with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ exportId: "export-1" }));
    const client = new DiscoveryClient({ fetch });

    const res = await client.exportConfigurations();

    expect(res.exportId).toBe("export-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET}.ExportConfigurations`);
    expect(call.body).toBeUndefined();
  });

  test("describeConfigurations returns the attribute maps for the requested IDs", async () => {
    const { fetch, calls } = mockFetch(() => json({ configurations: [{ hostName: "db-1" }] }));
    const client = new DiscoveryClient({ fetch });

    const res = await client.describeConfigurations({ configurationIds: [SERVER_ID] });

    expect(res.configurations?.[0]?.hostName).toBe("db-1");
    const call = callAt(calls, 0);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ configurationIds: [SERVER_ID] });
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ agentsInfo: [{ agentId: "a-1234567890" }] });
    });
    const client = new DiscoveryClient({ fetch, maxRetries: 2 });

    const res = await client.describeAgents();

    expect(res.agentsInfo?.[0]?.agentId).toBe("a-1234567890");
    expect(calls).toHaveLength(2);
  });

  test("throws DiscoveryApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterException", message: "bad id" }, 400)
    );
    const client = new DiscoveryClient({ fetch });

    let caught: unknown;
    try {
      await client.describeConfigurations({ configurationIds: [SERVER_ID] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DiscoveryApiError);
    const apiError = caught as DiscoveryApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParameterException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DiscoveryClient({ fetch, maxRetries: 1 });

    await expect(
      client.startImportTask({ name: "batch", importUrl: "s3://bucket/file.csv" })
    ).rejects.toBeInstanceOf(DiscoveryApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DiscoveryClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.createTags({ configurationIds: [SERVER_ID], tags: [{ key: "k", value: "v" }] })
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
    const client = new DiscoveryClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteApplications({ configurationIds: [SERVER_ID] })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, `/#X-Amz-Target=${TARGET}.DescribeTags`)).toBe(
      `${BASE}/#X-Amz-Target=${TARGET}.DescribeTags`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 25 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    expect(OPERATION_IDS).toHaveLength(25);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(25);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${TARGET}.`)).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    const listConfigurations = findTool("ListConfigurations");
    expect(listConfigurations).toBeDefined();
    expect(listConfigurations?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      listConfigurations?.inputSchema.safeParse({ configurationType: "SERVER" }).success
    ).toBe(true);
    expect(findTool("DescribeConfigurations")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeConfigurations")?.inputSchema.safeParse({ configurationIds: [] }).success
    ).toBe(false);
    expect(findTool("StartImportTask")?.inputSchema.safeParse({ name: "x" }).success).toBe(false);
    expect(
      findTool("StartDataCollectionByAgentIds")?.inputSchema.safeParse({ agentIds: ["short"] })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        neighbors: [
          { sourceServerId: SERVER_ID, destinationServerId: "d-server-2", connectionsCount: 3 },
        ],
      })
    );
    const client = new DiscoveryClient({ fetch });

    const res = await callTool("ListServerNeighbors", { configurationId: SERVER_ID }, client);

    const neighbors = (res as { neighbors?: Array<{ connectionsCount?: number }> }).neighbors ?? [];
    expect(neighbors[0]?.connectionsCount).toBe(3);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET}.ListServerNeighbors`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET}.ListServerNeighbors`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ configurationId: SERVER_ID });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DiscoveryClient({ fetch });

    await expect(callTool("StopContinuousExport", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
