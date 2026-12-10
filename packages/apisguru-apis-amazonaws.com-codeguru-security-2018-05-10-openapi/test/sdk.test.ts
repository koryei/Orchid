import { describe, expect, test } from "bun:test";
import {
  CodeGuruSecurityApiError,
  CodeGuruSecurityClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
  stripFragment,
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

const BASE = "https://codeguru-security.us-east-1.amazonaws.com";
const ARN = "arn:aws:codeguru-security:us-east-1:123456789012:scans/demo";
const RUN_ID = "11111111-2222-3333-4444-555555555555";

describe("CodeGuruSecurityClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/scans")).toBe(`${BASE}/scans`);
    expect(new CodeGuruSecurityClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://codeguru-security.eu-west-1.amazonaws.com/"
    );
  });

  test("createScan POSTs the JSON body to /scans", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ resourceId: {}, runId: RUN_ID, scanName: "demo", scanState: "InProgress" })
    );
    const client = new CodeGuruSecurityClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createScan({
      resourceId: {},
      scanName: "demo",
      scanType: "Express",
      tags: { team: "sec" },
    });

    expect(res.runId).toBe(RUN_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/scans`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      resourceId: {},
      scanName: "demo",
      scanType: "Express",
      tags: { team: "sec" },
    });
  });

  test("listScans sends pagination as query parameters and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ summaries: [], nextToken: "t2" }));
    const client = new CodeGuruSecurityClient({ fetch });

    const res = await client.listScans({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/scans?maxResults=5&nextToken=t1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("path parameters are filled and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ findings: [] }));
    const client = new CodeGuruSecurityClient({ fetch });

    await client.getFindings({ scanName: "my scan", status: "Open", maxResults: 2 });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/findings/my%20scan?maxResults=2&status=Open`);
    expect(call.method).toBe("GET");
    expect(() => fillPath("/findings/{scanName}", {})).toThrow(/Missing path parameter/);
  });

  test("getScan forwards the optional runId query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        analysisType: "Security",
        createdAt: "2023-01-01T00:00:00Z",
        runId: RUN_ID,
        scanName: "demo",
        scanState: "Successful",
      })
    );
    const client = new CodeGuruSecurityClient({ fetch });

    const res = await client.getScan({ runId: RUN_ID, scanName: "demo" });

    expect(res.scanState).toBe("Successful");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/scans/demo?runId=${RUN_ID}`);
    expect(call.method).toBe("GET");
  });

  test("untagResource issues a DELETE with repeated tagKeys query values", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new CodeGuruSecurityClient({ fetch });

    const res = await client.untagResource({ resourceArn: ARN, tagKeys: ["team", "env"] });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}?tagKeys=team&tagKeys=env`);
    expect(call.body).toBeUndefined();
  });

  test("tagResource POSTs the tag map to the scan ARN path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new CodeGuruSecurityClient({ fetch });

    await client.tagResource({ resourceArn: ARN, tags: { team: "sec" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ tags: { team: "sec" } });
  });

  test("updateAccountConfiguration PUTs the encryption config", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ encryptionConfig: { kmsKeyArn: "arn:aws:kms:us-east-1:123456789012:key/x" } })
    );
    const client = new CodeGuruSecurityClient({ fetch });

    const res = await client.updateAccountConfiguration({
      encryptionConfig: { kmsKeyArn: "arn:aws:kms:us-east-1:123456789012:key/x" },
    });

    expect(res.encryptionConfig.kmsKeyArn).toContain("arn:aws:kms");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/updateAccountConfiguration`);
    expect(call.method).toBe("PUT");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      encryptionConfig: { kmsKeyArn: "arn:aws:kms:us-east-1:123456789012:key/x" },
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ encryptionConfig: {} });
    });
    const client = new CodeGuruSecurityClient({ fetch, maxRetries: 2 });

    const res = await client.getAccountConfiguration();

    expect(res.encryptionConfig).toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("throws CodeGuruSecurityApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new CodeGuruSecurityClient({ fetch });

    let caught: unknown;
    try {
      await client.getScan({ scanName: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeGuruSecurityApiError);
    const apiError = caught as CodeGuruSecurityApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeGuruSecurityClient({ fetch, maxRetries: 1 });

    await expect(
      client.listFindingsMetrics({ endDate: "b", startDate: "a" })
    ).rejects.toBeInstanceOf(CodeGuruSecurityApiError);
    expect(calls).toHaveLength(2);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/scans")).toBe(`${BASE}/scans`);
    expect(appendQuery("/scans", { maxResults: undefined })).toBe("/scans");
    expect(appendQuery("/p?x=0#f", { maxResults: 1 })).toBe("/p?x=0&maxResults=1#f");
    expect(stripFragment("/metrics/summary#date")).toBe("/metrics/summary");
    expect(stripFragment("/scans")).toBe("/scans");
  });

  test("every declared endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{[^}]+\}/g, "resource");
      const url = new URL(client.buildUrl(stripFragment(filled)));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(stripFragment(filled));
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 13 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("GetScan")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetScan")?.inputSchema.safeParse({ scanName: "demo" }).success).toBe(true);
    expect(findTool("ListScans")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("ListScans")?.inputSchema.safeParse({ maxResults: 10 }).success).toBe(true);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "not-an-arn" }).success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: ARN }).success
    ).toBe(true);
    expect(
      findTool("BatchGetFindings")?.inputSchema.safeParse({ findingIdentifiers: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ findings: [{ id: "f1" }], nextToken: "n" }));
    const client = new CodeGuruSecurityClient({ fetch });

    const res = await callTool("GetFindings", { scanName: "demo" }, client);

    expect((res as { findings?: Array<{ id?: string }> }).findings?.[0]?.id).toBe("f1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/findings/demo`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeGuruSecurityClient({ fetch });

    await expect(callTool("GetScan", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
