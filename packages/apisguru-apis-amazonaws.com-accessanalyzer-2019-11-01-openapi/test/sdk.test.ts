import { describe, expect, test } from "bun:test";
import {
  AccessAnalyzerApiError,
  AccessAnalyzerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://access-analyzer.us-east-1.amazonaws.com";
const ANALYZER_ARN = "arn:aws:access-analyzer:us-east-1:123456789012:analyzer/a1";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/finding/{id}#analyzerArn")).toEqual({
      path: "/finding/{id}",
      fragmentKeys: ["analyzerArn"],
    });
    expect(splitTemplate("/analyzed-resource#analyzerArn&resourceArn").fragmentKeys).toEqual([
      "analyzerArn",
      "resourceArn",
    ]);
    expect(splitTemplate("/analyzer")).toEqual({ path: "/analyzer", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/analyzer/{analyzerName}", { analyzerName: "a1" })).toBe("/analyzer/a1");
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/analyzer/{analyzerName}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(encodePathParam("arn:aws:s3:::b")).toBe("arn%3Aaws%3As3%3A%3A%3Ab");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/analyzer", { nextToken: undefined, maxResults: undefined })).toBe(
      "/analyzer"
    );
    expect(appendQuery("/analyzer", { maxResults: 5 })).toBe("/analyzer?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/analyzer")).toBe(`${BASE}/analyzer`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("AccessAnalyzerClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/analyzer")).toBe(`${BASE}/analyzer`);
    expect(new AccessAnalyzerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://access-analyzer.eu-west-1.amazonaws.com/"
    );
  });

  test("getAnalyzer GETs the templated path and returns the analyzer", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ analyzer: { arn: ANALYZER_ARN, name: "a1", type: "ACCOUNT", status: "ACTIVE" } })
    );
    const client = new AccessAnalyzerClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getAnalyzer({ analyzerName: "a1" });

    expect(res.analyzer.name).toBe("a1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/analyzer/a1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("deleteAnalyzer sends clientToken as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new AccessAnalyzerClient({ fetch });

    await client.deleteAnalyzer({ analyzerName: "a1", clientToken: "tok" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/analyzer/a1?clientToken=tok`);
  });

  test("applyArchiveRule PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new AccessAnalyzerClient({ fetch });

    await client.applyArchiveRule({ analyzerArn: ANALYZER_ARN, ruleName: "r1" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/archive-rule`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ruleName).toBe("r1");
    expect(sent.analyzerArn).toBe(ANALYZER_ARN);
  });

  test("getFinding encodes the path id and passes analyzerArn as query", async () => {
    const { fetch, calls } = mockFetch(() => json({ finding: { id: "f-1", status: "ACTIVE" } }));
    const client = new AccessAnalyzerClient({ fetch });

    const res = await client.getFinding({ id: "f-1", analyzerArn: ANALYZER_ARN });

    expect(res.finding?.id).toBe("f-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/finding/f-1?analyzerArn=${encodeURIComponent(ANALYZER_ARN)}`);
  });

  test("getAnalyzedResource requires both fragment query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ resource: { resourceType: "AWS::S3::Bucket" } })
    );
    const client = new AccessAnalyzerClient({ fetch });

    await client.getAnalyzedResource({
      analyzerArn: ANALYZER_ARN,
      resourceArn: "arn:aws:s3:::b",
    });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/analyzed-resource");
    expect(url.searchParams.get("analyzerArn")).toBe(ANALYZER_ARN);
    expect(url.searchParams.get("resourceArn")).toBe("arn:aws:s3:::b");
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccessAnalyzerClient({ fetch });

    await client.untagResource({ resourceArn: "arn:aws:s3:::b", tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/tags/arn%3Aaws%3As3%3A%3A%3Ab");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("listFindings POSTs the body and keeps pagination in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ findings: [{ id: "f-1" }], nextToken: "t2" }));
    const client = new AccessAnalyzerClient({ fetch });

    const res = await client.listFindings({
      analyzerArn: ANALYZER_ARN,
      maxResults: 10,
      nextToken: "t1",
    });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/finding?maxResults=10&nextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.analyzerArn).toBe(ANALYZER_ARN);
    expect(sent.maxResults).toBeUndefined();
  });

  test("validatePolicy forwards locale and pagination", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ findings: [{ findingType: "ERROR", issueCode: "X" }] })
    );
    const client = new AccessAnalyzerClient({ fetch });

    const res = await client.validatePolicy({
      policyDocument: "{}",
      policyType: "IDENTITY_POLICY",
      locale: "EN",
      maxResults: 3,
    });

    expect(res.findings).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/policy/validation?maxResults=3`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.locale).toBe("EN");
    expect(sent.policyType).toBe("IDENTITY_POLICY");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ analyzers: [] });
    });
    const client = new AccessAnalyzerClient({ fetch, maxRetries: 2 });

    const res = await client.listAnalyzers();

    expect(res.analyzers).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws AccessAnalyzerApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AccessAnalyzerClient({ fetch });

    let caught: unknown;
    try {
      await client.startResourceScan({ analyzerArn: ANALYZER_ARN, resourceArn: "arn:aws:s3:::b" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AccessAnalyzerApiError);
    const apiError = caught as AccessAnalyzerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AccessAnalyzerClient({ fetch, maxRetries: 1 });

    await expect(client.getAnalyzer({ analyzerName: "a1" })).rejects.toBeInstanceOf(
      AccessAnalyzerApiError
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
    const client = new AccessAnalyzerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listAnalyzers()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AccessAnalyzerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listAccessPreviews({ analyzerArn: ANALYZER_ARN })).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        analyzerName: "a1",
        ruleName: "r1",
        jobId: "j1",
        accessPreviewId: "11111111-2222-3333-4444-555555555555",
        id: "f1",
        resourceArn: "arn:aws:s3:::b",
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 28 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(28);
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
    expect(findTool("GetAnalyzer")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetAnalyzer")?.inputSchema.safeParse({ analyzerName: "a1" }).success).toBe(true);
    expect(findTool("GetAnalyzer")?.inputSchema.safeParse({ analyzerName: "1bad" }).success).toBe(
      false
    );
    expect(
      findTool("GetAccessPreview")?.inputSchema.safeParse({
        accessPreviewId: "nope",
        analyzerArn: ANALYZER_ARN,
      }).success
    ).toBe(false);
    expect(findTool("ValidatePolicy")?.inputSchema.safeParse({ policyDocument: "{}" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new AccessAnalyzerClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: "arn:aws:s3:::b" }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/arn%3Aaws%3As3%3A%3A%3Ab`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccessAnalyzerClient({ fetch });

    await expect(callTool("GetAnalyzer", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
