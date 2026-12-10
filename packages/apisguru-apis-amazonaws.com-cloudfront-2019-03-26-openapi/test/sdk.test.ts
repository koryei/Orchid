import { describe, expect, test } from "bun:test";
import {
  CloudFrontApiError,
  CloudFrontClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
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

const BASE = "https://cloudfront.amazonaws.com";

describe("CloudFrontClient", () => {
  test("defaults to the documented base URL and resolves paths same-origin", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2019-03-26/distribution")).toBe(`${BASE}/2019-03-26/distribution`);
    expect(resolveSameOrigin(BASE, "/2019-03-26/public-key")).toBe(`${BASE}/2019-03-26/public-key`);
  });

  test("createDistribution POSTs the config body to the distribution path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Distribution: { Id: "EDFDVBD632BHDS5" } }));
    const client = new CloudFrontClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createDistribution({ DistributionConfig: { Enabled: true } });

    expect((res.Distribution as JsonObject).Id).toBe("EDFDVBD632BHDS5");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2019-03-26/distribution`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).DistributionConfig).toEqual({
      Enabled: true,
    });
  });

  test("listDistributions appends pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ DistributionList: { Quantity: 0 } }));
    const client = new CloudFrontClient({ fetch });

    await client.listDistributions({ Marker: "m-1", MaxItems: "5" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/2019-03-26/distribution?Marker=m-1&MaxItems=5`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("createDistributionWithTags keeps the fragment and sends the WithTags query flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ Distribution: {} }));
    const client = new CloudFrontClient({ fetch });

    await client.createDistributionWithTags({ DistributionConfigWithTags: {} });

    expect(callAt(calls, 0).url).toBe(`${BASE}/2019-03-26/distribution?WithTags=true#WithTags`);
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("updateDistribution substitutes the path id and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ Distribution: { Id: "D1" } }));
    const client = new CloudFrontClient({ fetch });

    await client.updateDistribution(
      { Id: "D1", "If-Match": "E2QWRUHAPOMQZL" },
      { DistributionConfig: { Enabled: false } }
    );

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2019-03-26/distribution/D1/config`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe("E2QWRUHAPOMQZL");
  });

  test("deletePublicKey issues a DELETE without a body and returns undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CloudFrontClient({ fetch });

    const res = await client.deletePublicKey({ Id: "K1", "If-Match": "etag" });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/2019-03-26/public-key/K1`);
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("getInvalidation expands both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Invalidation: { Id: "I1" } }));
    const client = new CloudFrontClient({ fetch });

    await client.getInvalidation({ DistributionId: "D1", Id: "I1" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/2019-03-26/distribution/D1/invalidation/I1`);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ PublicKey: { Id: "K1" } });
    });
    const client = new CloudFrontClient({ fetch, maxRetries: 2 });

    const res = await client.getPublicKey({ Id: "K1" });

    expect((res.PublicKey as JsonObject).Id).toBe("K1");
    expect(calls).toHaveLength(2);
  });

  test("throws CloudFrontApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new CloudFrontClient({ fetch });

    let caught: unknown;
    try {
      await client.getDistribution({ Id: "D1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    expect((caught as CloudFrontApiError).status).toBe(400);
    expect(((caught as CloudFrontApiError).body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new CloudFrontClient({ fetch, maxRetries: 1 });

    await expect(client.getStreamingDistribution({ Id: "S1" })).rejects.toBeInstanceOf(
      CloudFrontApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudFrontClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getPublicKeyConfig({ Id: "K1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("every declared endpoint path stays on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const expanded = endpoint.path.replace(/\{[A-Za-z0-9_]+\}/g, "X1");
      const url = new URL(client.buildUrl(expanded));
      expect(url.origin).toBe(BASE);
    }
  });

  test("appendQuery and expandPath handle edge cases", () => {
    expect(appendQuery("/a", {})).toBe("/a");
    expect(appendQuery("/a", { b: undefined })).toBe("/a");
    expect(appendQuery("/a#H", { b: "1" })).toBe("/a?b=1#H");
    expect(appendQuery("/a?x=0#H", { b: "1" })).toBe("/a?x=0&b=1#H");
    expect(expandPath("/d/{Id}/c", { Id: "a b" })).toBe("/d/a%20b/c");
    expect(() => expandPath("/d/{Id}", {})).toThrow(/missing path parameter/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 45 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(45);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(45);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/2019-03-26/")).toBe(true);
      expect(endpoint.operationId.endsWith("2019_03_26")).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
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
    expect(findTool("GetDistribution2019_03_26")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetDistribution2019_03_26")?.inputSchema.safeParse({ Id: "D1" }).success
    ).toBe(true);
    expect(
      findTool("ListTagsForResource2019_03_26")?.inputSchema.safeParse({ Resource: "nope" }).success
    ).toBe(false);
    expect(
      findTool("CreateDistribution2019_03_26")?.inputSchema.safeParse({}).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DistributionList: { Quantity: 1, Items: [{ Id: "D1" }] } })
    );
    const client = new CloudFrontClient({ fetch });

    const res = await callTool("ListDistributions2019_03_26", { MaxItems: "2" }, client);

    const items = ((res as JsonObject).DistributionList as JsonObject).Items as JsonObject[];
    expect(items[0]?.Id).toBe("D1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2019-03-26/distribution?MaxItems=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });

    await expect(callTool("GetInvalidation2019_03_26", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
