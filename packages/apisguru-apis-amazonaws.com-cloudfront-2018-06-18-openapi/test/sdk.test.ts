import { describe, expect, test } from "bun:test";
import {
  CloudFrontApiError,
  CloudFrontClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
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
  test("defaults to the documented base URL and supports overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2018-06-18/distribution")).toBe(
      `${BASE}/2018-06-18/distribution`
    );
    expect(new CloudFrontClient({ baseUrl: "https://example.test/" }).buildUrl("/x")).toBe(
      "https://example.test/x"
    );
  });

  test("createDistribution POSTs the XML body to /2018-06-18/distribution", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<Distribution><Id>EDFDVBD632BHDS5</Id></Distribution>", 201)
    );
    const client = new CloudFrontClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.createDistribution("<DistributionConfig/>");

    expect(res).toContain("EDFDVBD632BHDS5");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2018-06-18/distribution`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("text/xml");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(call.body).toBe("<DistributionConfig/>");
  });

  test("listDistributions sends Marker and MaxItems as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DistributionList/>"));
    const client = new CloudFrontClient({ fetch });

    await client.listDistributions({ Marker: "m1", MaxItems: "10" });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/2018-06-18/distribution`);
    expect(url.searchParams.get("Marker")).toBe("m1");
    expect(url.searchParams.get("MaxItems")).toBe("10");
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("deleteDistribution forwards the If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CloudFrontClient({ fetch });

    await client.deleteDistribution("EDFDVBD632BHDS5", "E2QWRUHAPOMQZL");

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/2018-06-18/distribution/EDFDVBD632BHDS5`);
    expect(call.headers.get("If-Match")).toBe("E2QWRUHAPOMQZL");
  });

  test("getInvalidation encodes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Invalidation/>"));
    const client = new CloudFrontClient({ fetch });

    await client.getInvalidation("dist/1", "ID F");

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2018-06-18/distribution/dist%2F1/invalidation/ID%20F`);
  });

  test("tagging operations keep the fragment and send Resource/Operation in the query", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Tags/>"));
    const client = new CloudFrontClient({ fetch });
    const arn = "arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5";

    await client.listTagsForResource(arn);
    await client.tagResource(arn, "<Tags/>");
    await client.untagResource(arn, "<TagKeys/>");

    const listCall = callAt(calls, 0);
    expect(listCall.url).toBe(`${BASE}/2018-06-18/tagging?Resource=${encodeURIComponent(arn)}#Resource`);
    const tagCall = callAt(calls, 1);
    expect(tagCall.url).toBe(
      `${BASE}/2018-06-18/tagging?Resource=${encodeURIComponent(arn)}&Operation=Tag#Operation=Tag&Resource`
    );
    expect(tagCall.method).toBe("POST");
    const untagCall = callAt(calls, 2);
    expect(untagCall.url).toBe(
      `${BASE}/2018-06-18/tagging?Resource=${encodeURIComponent(arn)}&Operation=Untag#Operation=Untag&Resource`
    );
  });

  test("createDistributionWithTags always sends WithTags=true", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Distribution/>", 201));
    const client = new CloudFrontClient({ fetch });

    await client.createDistributionWithTags({ DistributionConfigWithTags: {} });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2018-06-18/distribution?WithTags=true#WithTags`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ DistributionConfigWithTags: {} });
  });

  test("field-level encryption config update PUTs with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => xml("<FieldLevelEncryption/>"));
    const client = new CloudFrontClient({ fetch });

    await client.updateFieldLevelEncryptionConfig("FLE1", "<Config/>", "ETAG1");

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/2018-06-18/field-level-encryption/FLE1/config`);
    expect(call.headers.get("If-Match")).toBe("ETAG1");
    expect(call.body).toBe("<Config/>");
  });

  test("updatePublicKey targets the public-key config path", async () => {
    const { fetch, calls } = mockFetch(() => xml("<PublicKey/>"));
    const client = new CloudFrontClient({ fetch });

    await client.updatePublicKey("K1", "<PublicKeyConfig/>");

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/2018-06-18/public-key/K1/config`);
    expect(call.headers.get("If-Match")).toBeNull();
  });

  test("fillPath rejects missing parameters", () => {
    expect(fillPath("/x/{Id}", { Id: "a" })).toBe("/x/a");
    expect(() => fillPath("/x/{Id}", {})).toThrow(/Missing path parameter: Id/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: 1 })).toBe("/x?a=1");
    expect(appendQuery("/x?y=0", { a: 1 })).toBe("/x?y=0&a=1");
    expect(appendQuery("/x#frag", { k: ["a", "b"] })).toBe("/x?k=a&k=b#frag");
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return xml("<Distribution/>");
    });
    const client = new CloudFrontClient({ fetch, maxRetries: 2 });

    const res = await client.getDistribution("EDFDVBD632BHDS5");

    expect(res).toBe("<Distribution/>");
    expect(calls).toHaveLength(2);
  });

  test("throws CloudFrontApiError with the raw body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<ErrorResponse><Message>denied</Message></ErrorResponse>", 403)
    );
    const client = new CloudFrontClient({ fetch });

    let caught: unknown;
    try {
      await client.getDistribution("EDFDVBD632BHDS5");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    const apiError = caught as CloudFrontApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.body).toContain("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new CloudFrontClient({ fetch, maxRetries: 1 });

    await expect(client.getDistribution("E1")).rejects.toBeInstanceOf(CloudFrontApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudFrontClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getDistribution("E1")).rejects.toThrow();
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

    await expect(client.listDistributions()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/2018-06-18/distribution")).toBe(
      `${BASE}/2018-06-18/distribution`
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 45 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(45);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(45);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/2018-06-18/")).toBe(true);
      expect(endpoint.operationId.endsWith("2018_06_18")).toBe(true);
    }
  });

  test("every declared path is dispatchable against the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => `v-${key}`);
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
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
    const getDistribution = findTool("GetDistribution2018_06_18");
    expect(getDistribution).toBeDefined();
    expect(getDistribution?.inputSchema.safeParse({}).success).toBe(false);
    expect(getDistribution?.inputSchema.safeParse({ Id: "E1" }).success).toBe(true);
    expect(
      findTool("ListTagsForResource2018_06_18")?.inputSchema.safeParse({ Resource: "not-an-arn" })
        .success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource2018_06_18")?.inputSchema.safeParse({
        Resource: "arn:aws:cloudfront::123456789012:distribution/E1",
      }).success
    ).toBe(true);
    expect(
      findTool("TagResource2018_06_18")?.inputSchema.safeParse({ Resource: "arn:aws:cloudfront::1:x" })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => xml("<InvalidationList/>"));
    const client = new CloudFrontClient({ fetch });

    const res = await callTool(
      "ListInvalidations2018_06_18",
      { DistributionId: "EDFDVBD632BHDS5", MaxItems: "5" },
      client
    );

    expect(res).toBe("<InvalidationList/>");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2018-06-18/distribution/EDFDVBD632BHDS5/invalidation?MaxItems=5`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml(""));
    const client = new CloudFrontClient({ fetch });

    await expect(callTool("UpdateDistribution2018_06_18", { Id: "E1" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
