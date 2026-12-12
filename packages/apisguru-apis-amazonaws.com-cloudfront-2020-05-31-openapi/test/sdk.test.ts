import { describe, expect, test } from "bun:test";
import {
  CloudFrontApiError,
  CloudFrontClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SDK_OPERATIONS,
  appendQuery,
  buildOperationPath,
  createClient,
  expandPath,
  findOperation,
  resolveSameOrigin,
  type JsonObject,
  type TokenProvider,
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
    expect(createClient().buildUrl("/2020-05-31/distribution")).toBe(
      `${BASE}/2020-05-31/distribution`
    );
    expect(resolveSameOrigin(BASE, "/2020-05-31/public-key")).toBe(`${BASE}/2020-05-31/public-key`);
  });

  test("call dispatches a body operation by operationId", async () => {
    const { fetch, calls } = mockFetch(() => json({ CachePolicy: { Id: "C1" } }, 201));
    const client = new CloudFrontClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.call({
      operationId: "CreateCachePolicy2020_05_31",
      body: { CachePolicyConfig: { Name: "p1" } },
    });

    expect((res.CachePolicy as JsonObject).Id).toBe("C1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2020-05-31/cache-policy`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).CachePolicyConfig).toEqual({
      Name: "p1",
    });
  });

  test("call appends pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ DistributionList: { Quantity: 0 } }));
    const client = new CloudFrontClient({ fetch });

    await client.call({
      operationId: "ListDistributions2020_05_31",
      params: { Marker: "m-1", MaxItems: "5" },
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/2020-05-31/distribution?Marker=m-1&MaxItems=5`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("call keeps the template fragment after the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Distribution: {} }, 201));
    const client = new CloudFrontClient({ fetch });

    await client.call({
      operationId: "CreateDistributionWithTags2020_05_31",
      params: { WithTags: true },
      body: { DistributionConfigWithTags: {} },
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/2020-05-31/distribution?WithTags=true#WithTags`);
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("call substitutes path and query parameters for associate-alias", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new CloudFrontClient({ fetch });

    await client.call({
      operationId: "AssociateAlias2020_05_31",
      params: { TargetDistributionId: "T1", Alias: "www.example.com" },
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/2020-05-31/distribution/T1/associate-alias?Alias=www.example.com#Alias`
    );
    expect(call.method).toBe("PUT");
  });

  test("call forwards declared header parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ FunctionSummary: {} }));
    const client = new CloudFrontClient({ fetch });

    await client.call({
      operationId: "UpdateFunction2020_05_31",
      params: { Name: "fn", "If-Match": "E2QWRUHAPOMQZL" },
      body: { FunctionCode: "async function handler() {}" },
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2020-05-31/function/fn#If-Match`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe("E2QWRUHAPOMQZL");
  });

  test("call issues a DELETE without a body and returns undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CloudFrontClient({ fetch });

    const res = await client.call({
      operationId: "DeletePublicKey2020_05_31",
      params: { Id: "K1", "If-Match": "etag" },
    });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/2020-05-31/public-key/K1`);
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("call expands nested path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Invalidation: { Id: "I1" } }));
    const client = new CloudFrontClient({ fetch });

    await client.call({
      operationId: "GetInvalidation2020_05_31",
      params: { DistributionId: "D1", Id: "I1" },
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/2020-05-31/distribution/D1/invalidation/I1`);
  });

  test("call rejects unknown operations, missing parameters and bodies on bodyless operations", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });

    await expect(client.call({ operationId: "Nope2020_05_31" })).rejects.toThrow(
      /unknown operation/
    );
    await expect(client.call({ operationId: "GetDistribution2020_05_31" })).rejects.toThrow(
      /missing required parameter: Id/
    );
    await expect(
      client.call({ operationId: "GetDistribution2020_05_31", params: { Id: "D1" }, body: {} })
    ).rejects.toThrow(/does not accept a request body/);
    expect(calls).toHaveLength(0);
  });

  test("call rejects prototype-pollution bodies before any network activity", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as JsonObject;

    await expect(
      client.call({ operationId: "CreateCachePolicy2020_05_31", body: polluted })
    ).rejects.toThrow(/forbidden key/);
    expect(calls).toHaveLength(0);
  });

  test("call rejects traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });

    await expect(
      client.call({ operationId: "GetDistribution2020_05_31", params: { Id: "../secrets" } })
    ).rejects.toThrow(/unsafe path parameter/);
    await expect(
      client.call({ operationId: "GetDistribution2020_05_31", params: { Id: "%2e%2e" } })
    ).rejects.toThrow(/unsafe path parameter/);
    expect(calls).toHaveLength(0);
  });

  test("call rejects CRLF injection in header parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });

    await expect(
      client.call({
        operationId: "UpdateFunction2020_05_31",
        params: { Name: "fn", "If-Match": "abc\r\nX-Evil: 1" },
        body: { FunctionCode: "x" },
      })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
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

    const res = await client.call({ operationId: "GetPublicKey2020_05_31", params: { Id: "K1" } });

    expect((res.PublicKey as JsonObject).Id).toBe("K1");
    expect(calls).toHaveLength(2);
  });

  test("throws CloudFrontApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new CloudFrontClient({ fetch });

    let caught: unknown;
    try {
      await client.call({ operationId: "GetDistribution2020_05_31", params: { Id: "D1" } });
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

    await expect(
      client.call({ operationId: "GetStreamingDistribution2020_05_31", params: { Id: "S1" } })
    ).rejects.toBeInstanceOf(CloudFrontApiError);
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

    await expect(
      client.call({ operationId: "GetPublicKeyConfig2020_05_31", params: { Id: "K1" } })
    ).rejects.toThrow();
  });

  test("single-flights concurrent token refreshes", async () => {
    let refreshes = 0;
    const provider: TokenProvider = {
      getToken: () => undefined,
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "tok";
      },
    };
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch, tokenProvider: provider });

    await Promise.all([
      client.call({ operationId: "ListDistributions2020_05_31" }),
      client.call({ operationId: "ListKeyGroups2020_05_31" }),
      client.call({ operationId: "ListPublicKeys2020_05_31" }),
    ]);

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(callAt(calls, 0).headers.get("Authorization")).toBe("Bearer tok");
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

  test("appendQuery, expandPath and buildOperationPath handle edge cases", () => {
    expect(appendQuery("/a", {})).toBe("/a");
    expect(appendQuery("/a", { b: undefined })).toBe("/a");
    expect(appendQuery("/a#H", { b: "1" })).toBe("/a?b=1#H");
    expect(appendQuery("/a?x=0#H", { b: "1" })).toBe("/a?x=0&b=1#H");
    expect(expandPath("/d/{Id}/c", { Id: "a b" })).toBe("/d/a%20b/c");
    expect(() => expandPath("/d/{Id}", {})).toThrow(/missing path parameter/);
    const op = findOperation("GetDistribution2020_05_31");
    expect(op).toBeDefined();
    if (op === undefined) return;
    expect(buildOperationPath(op, { Id: "D1" })).toBe("/2020-05-31/distribution/D1");
    expect(() => buildOperationPath(op, {})).toThrow(/missing required parameter: Id/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 106 unique operations with versioned operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(106);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(106);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/2020-05-31/")).toBe(true);
      expect(endpoint.operationId.endsWith("2020_05_31")).toBe(true);
    }
  });

  test("operations carry the declared parameters of each endpoint", () => {
    expect(SDK_OPERATIONS).toHaveLength(SDK_ENDPOINTS.length);
    const get = findOperation("GetDistribution2020_05_31");
    expect(get?.params).toEqual([{ name: "Id", in: "path", required: true }]);
    const list = findOperation("ListCachePolicies2020_05_31");
    expect(list?.params.map((p) => p.name)).toEqual(["Type", "Marker", "MaxItems"]);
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
    expect(findTool("GetDistribution2020_05_31")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetDistribution2020_05_31")?.inputSchema.safeParse({ Id: "D1" }).success).toBe(
      true
    );
    expect(
      findTool("GetDistribution2020_05_31")?.inputSchema.safeParse({ Id: "../etc/passwd" }).success
    ).toBe(false);
    expect(
      findTool("GetDistribution2020_05_31")?.inputSchema.safeParse({ Id: "D1", Extra: "x" }).success
    ).toBe(false);
    expect(findTool("CreateCachePolicy2020_05_31")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("UpdateFunction2020_05_31")?.inputSchema.safeParse({
        Name: "fn",
        "If-Match": "ok\r\nX-Evil: 1",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("input schemas reject prototype-pollution bodies", () => {
    const polluted = JSON.parse('{"body":{"__proto__":{"isAdmin":true}}}') as JsonObject;
    expect(findTool("CreateCachePolicy2020_05_31")?.inputSchema.safeParse(polluted).success).toBe(
      false
    );
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DistributionList: { Quantity: 1, Items: [{ Id: "D1" }] } })
    );
    const client = new CloudFrontClient({ fetch });

    const res = await callTool("ListDistributions2020_05_31", { MaxItems: "2" }, client);

    const items = ((res as JsonObject).DistributionList as JsonObject).Items as JsonObject[];
    expect(items[0]?.Id).toBe("D1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2020-05-31/distribution?MaxItems=2`);
    expect(call.method).toBe("GET");
  });

  test("handler sends path, header and body values", async () => {
    const { fetch, calls } = mockFetch(() => json({ Distribution: { Id: "D1" } }));
    const client = new CloudFrontClient({ fetch });

    await callTool(
      "UpdateDistribution2020_05_31",
      { Id: "D1", "If-Match": "etag", body: { DistributionConfig: { Enabled: false } } },
      client
    );

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2020-05-31/distribution/D1/config`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe("etag");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).DistributionConfig).toEqual({
      Enabled: false,
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });

    await expect(callTool("GetInvalidation2020_05_31", {}, client)).rejects.toThrow();
    await expect(callTool("GetDistribution2020_05_31", { Id: "../escape" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
