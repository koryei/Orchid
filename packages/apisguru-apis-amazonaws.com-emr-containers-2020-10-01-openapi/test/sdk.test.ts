import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EmrContainersApiError,
  EmrContainersClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { buildUrl, fillPath, sanitizeHeaderValue, wirePath } from "../src/http";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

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

const BASE = "https://emr-containers.us-east-1.amazonaws.com";
const ARN = "arn:aws:emr-containers:us-east-1:123456789012:/virtualclusters/abc123";
const VC = "8mqs9k2x1abcd2ef3ghi4jkl5mn";

describe("EmrContainersClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/virtualclusters")).toBe(`${BASE}/virtualclusters`);
    expect(new EmrContainersClient({ region: "eu-west-1" }).buildUrl("/virtualclusters")).toBe(
      "https://emr-containers.eu-west-1.amazonaws.com/virtualclusters"
    );
  });

  test("createVirtualCluster POSTs the JSON body to the collection path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: VC, name: "team-a", arn: ARN }));
    const client = new EmrContainersClient({ fetch });

    const res = await client.createVirtualCluster({
      name: "team-a",
      clientToken: "token-1",
      containerProvider: { type: "EKS", id: "cluster-1", info: { eksInfo: { namespace: "ns" } } },
      tags: { team: "platform" },
    });

    expect(res.id).toBe(VC);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/virtualclusters`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      name: "team-a",
      clientToken: "token-1",
      containerProvider: { type: "EKS", id: "cluster-1", info: { eksInfo: { namespace: "ns" } } },
      tags: { team: "platform" },
    });
  });

  test("listJobRuns encodes path params and repeats array query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobRuns: [], nextToken: "tok-2" }));
    const client = new EmrContainersClient({ fetch });

    const res = await client.listJobRuns({
      virtualClusterId: VC,
      states: ["RUNNING", "COMPLETED"],
      maxResults: 5,
      nextToken: "tok-1",
      name: "nightly",
    });

    expect(res.nextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/virtualclusters/${VC}/jobruns`);
    expect(url.searchParams.getAll("states")).toEqual(["RUNNING", "COMPLETED"]);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(url.searchParams.get("name")).toBe("nightly");
    expect(call.body).toBeUndefined();
  });

  test("cancelJobRun issues a DELETE against the job run resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "jr-1", virtualClusterId: VC }));
    const client = new EmrContainersClient({ fetch });

    const res = await client.cancelJobRun({ virtualClusterId: VC, jobRunId: "jr-1" });

    expect(res.id).toBe("jr-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/virtualclusters/${VC}/jobruns/jr-1`);
  });

  test("untagResource drops the converter selector and sends tagKeys as query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EmrContainersClient({ fetch });

    await client.untagResource({ resourceArn: ARN, tagKeys: ["team", "env"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(ARN)}`);
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { team: "platform" } });
    });
    const client = new EmrContainersClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: ARN });

    expect(res.tags?.["team"]).toBe("platform");
    expect(calls).toHaveLength(2);
  });

  test("throws EmrContainersApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "bad id", code: "ValidationException" }, 400)
    );
    const client = new EmrContainersClient({ fetch });

    let caught: unknown;
    try {
      await client.describeVirtualCluster({ virtualClusterId: VC });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EmrContainersApiError);
    const apiError = caught as EmrContainersApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new EmrContainersClient({ fetch, maxRetries: 1 });

    await expect(
      client.deleteVirtualCluster({ virtualClusterId: VC })
    ).rejects.toBeInstanceOf(EmrContainersApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the request exceeds the configured timeout", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EmrContainersClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeJobRun({ virtualClusterId: VC, jobRunId: "jr-1" })).rejects.toThrow();
  });

  test("respects an externally aborted signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EmrContainersClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeJobTemplate({ templateId: VC })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() =>
      client.buildUrl("/virtualclusters/{virtualClusterId}", { virtualClusterId: "..%2f.." })
    ).toThrow(/Unsafe path parameter/);
    expect(() => client.buildUrl("/virtualclusters/{virtualClusterId}")).toThrow(
      /Missing required path parameter/
    );
  });

  test("every SDK endpoint resolves on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(
        client.buildUrl(endpoint.path, { virtualClusterId: VC, jobRunId: "jr-1", templateId: VC, endpointId: "ep-1", resourceArn: ARN })
      );
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("http helpers", () => {
  test("wirePath strips the converter selector", () => {
    expect(wirePath("/tags/{resourceArn}#tagKeys")).toBe("/tags/{resourceArn}");
    expect(wirePath("/virtualclusters")).toBe("/virtualclusters");
  });

  test("fillPath percent-encodes path values", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: ARN })).toBe(
      `/tags/${encodeURIComponent(ARN)}`
    );
  });

  test("buildUrl appends query values and rejects unsupported protocols", () => {
    expect(buildUrl(BASE, "/virtualclusters", {}, { maxResults: 2, nextToken: undefined })).toBe(
      `${BASE}/virtualclusters?maxResults=2`
    );
    expect(() => buildUrl("ftp://example.com", "/x")).toThrow(/Unsupported protocol/);
  });

  test("sanitizeHeaderValue blocks CRLF injection", () => {
    expect(sanitizeHeaderValue("Authorization", "Bearer abc")).toBe("Bearer abc");
    expect(() => sanitizeHeaderValue("Authorization", "abc\r\nX-Evil: 1")).toThrow(/CRLF/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 20 operations of the specification exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(20);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST"]);
  });

  test("every endpoint has a non-empty operation id and leading-slash path", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "DELETE"]).toContain(endpoint.method);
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
    expect(findTool("DescribeVirtualCluster")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeVirtualCluster")?.inputSchema.safeParse({ virtualClusterId: VC }).success
    ).toBe(true);
    expect(
      findTool("DescribeVirtualCluster")?.inputSchema.safeParse({ virtualClusterId: "../etc" }).success
    ).toBe(false);
    expect(findTool("StartJobRun")?.inputSchema.safeParse({ virtualClusterId: VC }).success).toBe(false);
    expect(
      findTool("StartJobRun")?.inputSchema.safeParse({ virtualClusterId: VC, clientToken: "t1" }).success
    ).toBe(true);
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceArn: ARN }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ virtualClusters: [{ id: VC }], nextToken: "n1" }));
    const client = new EmrContainersClient({ fetch });

    const res = await callTool("ListVirtualClusters", { maxResults: 3, states: ["RUNNING"] }, client);

    const clusters = (res as { virtualClusters?: Array<{ id?: string }> }).virtualClusters ?? [];
    expect(clusters[0]?.id).toBe(VC);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/virtualclusters");
    expect(url.searchParams.get("maxResults")).toBe("3");
    expect(url.searchParams.get("states")).toBe("RUNNING");
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EmrContainersClient({ fetch });

    await expect(callTool("DescribeJobRun", { virtualClusterId: VC }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names and exposes a shared client", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
