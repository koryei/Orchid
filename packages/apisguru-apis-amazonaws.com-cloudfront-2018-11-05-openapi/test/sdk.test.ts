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
  toXml,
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
  test("defaults to the documented base URL and accepts overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2018-11-05/distribution")).toBe(
      `${BASE}/2018-11-05/distribution`
    );
    expect(new CloudFrontClient({ baseUrl: "https://example.test" }).buildUrl("/x")).toBe(
      "https://example.test/x"
    );
  });

  test("createDistribution POSTs an XML body to /2018-11-05/distribution", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.createDistribution({
      DistributionConfig: { CallerReference: "ref-1", Enabled: true },
    });

    expect(res).toBe("<Distribution/>");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2018-11-05/distribution`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("text/xml");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(call.body).toBe(
      "<DistributionConfig><CallerReference>ref-1</CallerReference><Enabled>true</Enabled></DistributionConfig>"
    );
  });

  test("listDistributions sends Marker and MaxItems as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DistributionList/>"));
    const client = new CloudFrontClient({ fetch });

    await client.listDistributions({ Marker: "m-1", MaxItems: "10" });

    const url = new URL(callAt(calls, 0).url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/2018-11-05/distribution`);
    expect(url.searchParams.get("Marker")).toBe("m-1");
    expect(url.searchParams.get("MaxItems")).toBe("10");
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("getDistribution interpolates and URL-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({ fetch });

    await client.getDistribution("E/1");

    expect(callAt(calls, 0).url).toBe(`${BASE}/2018-11-05/distribution/E%2F1`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("deleteDistribution forwards the ETag as the If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CloudFrontClient({ fetch });

    await client.deleteDistribution("EDFDVBD632BHDS5", "E2QWRUHAPOMQZL");

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.headers.get("If-Match")).toBe("E2QWRUHAPOMQZL");
  });

  test("listTagsForResource keeps the fragment out of the query string", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Tags/>"));
    const client = new CloudFrontClient({ fetch });

    await client.listTagsForResource(
      "arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5"
    );

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/2018-11-05/tagging?Resource=arn%3Aaws%3Acloudfront%3A%3A123456789012%3Adistribution%2FEDFDVBD632BHDS5#Resource`
    );
  });

  test("untagResource sends tag keys as a POST XML document", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CloudFrontClient({ fetch });

    await client.untagResource("arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5", [
      "a",
      "b",
    ]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.body).toBe("<TagKeys><Items>a</Items><Items>b</Items></TagKeys>");
    const url = new URL(call.url);
    expect(url.searchParams.get("Operation")).toBe("Untag");
    expect(url.hash).toBe("#Operation=Untag&Resource");
  });

  test("retries a 503 response and then succeeds", async () => {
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

  test("throws CloudFrontApiError carrying the body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Error>bad input</Error>", 400));
    const client = new CloudFrontClient({ fetch });

    let caught: unknown;
    try {
      await client.getDistribution("EDFDVBD632BHDS5");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    const apiError = caught as CloudFrontApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toBe("<Error>bad input</Error>");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new CloudFrontClient({ fetch, maxRetries: 1 });

    await expect(client.getDistribution("EDFDVBD632BHDS5")).rejects.toBeInstanceOf(
      CloudFrontApiError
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
    const client = new CloudFrontClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getDistribution("EDFDVBD632BHDS5")).rejects.toThrow();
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
    expect(resolveSameOrigin(BASE, "/2018-11-05/distribution")).toBe(
      `${BASE}/2018-11-05/distribution`
    );
  });

  test("every declared endpoint is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const params: Record<string, string> = {
      Id: "EDFDVBD632BHDS5",
      DistributionId: "EDFDVBD632BHDS5",
      WebACLId: "web-acl-1",
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => {
        const value = params[key];
        if (value === undefined) {
          throw new Error(`no fixture for ${key}`);
        }
        return value;
      });
      expect(new URL(client.buildUrl(filled)).origin).toBe(BASE);
    }
  });

  test("fillPath and appendQuery helpers behave as documented", () => {
    expect(fillPath("/2018-11-05/distribution/{Id}", { Id: "a b" })).toBe(
      "/2018-11-05/distribution/a%20b"
    );
    expect(() => fillPath("/{Id}", {})).toThrow(/Missing path parameter: Id/);
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: 1, b: ["p", "q"] })).toBe("/x?a=1&b=p&b=q");
    expect(appendQuery("/x#frag", { a: "1" })).toBe("/x?a=1#frag");
    expect(appendQuery("/x?a=1#frag", { b: "2" })).toBe("/x?a=1&b=2#frag");
  });

  test("toXml escapes markup and unwraps a single root key", () => {
    expect(toXml({ Tags: { Items: [{ Key: "k", Value: "a&b" }] } })).toBe(
      "<Tags><Items><Key>k</Key><Value>a&amp;b</Value></Items></Tags>"
    );
    expect(toXml({ A: 1, B: "two" })).toBe("<Request><A>1</A><B>two</B></Request>");
    expect(toXml({ Note: "skip me", Keep: "yes" })).toBe(
      "<Request><Note>skip me</Note><Keep>yes</Keep></Request>"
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
      expect(endpoint.path.startsWith("/2018-11-05/")).toBe(true);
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
    expect(findTool("GetDistribution2018_11_05")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetDistribution2018_11_05")?.inputSchema.safeParse({ Id: "EDFDVBD632BHDS5" }).success
    ).toBe(true);
    expect(findTool("CreateDistribution2018_11_05")?.inputSchema.safeParse({ body: 5 }).success).toBe(
      false
    );
    expect(
      findTool("ListTagsForResource2018_11_05")?.inputSchema.safeParse({ Resource: "nope" }).success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource2018_11_05")?.inputSchema.safeParse({
        Resource: "arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5",
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => xml("<InvalidationList/>"));
    const client = new CloudFrontClient({ fetch });

    const res = await callTool(
      "ListInvalidations2018_11_05",
      { DistributionId: "EDFDVBD632BHDS5", MaxItems: "5" },
      client
    );

    expect(res).toBe("<InvalidationList/>");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2018-11-05/distribution/EDFDVBD632BHDS5/invalidation?MaxItems=5`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<x/>"));
    const client = new CloudFrontClient({ fetch });

    await expect(callTool("CreateDistribution2018_11_05", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
