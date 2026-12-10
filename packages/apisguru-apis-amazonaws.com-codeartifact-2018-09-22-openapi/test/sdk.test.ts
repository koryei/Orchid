import { describe, expect, test } from "bun:test";
import {
  CodeArtifactApiError,
  CodeArtifactClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  buildPath,
  createClient,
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

const BASE = "https://codeartifact.us-east-1.amazonaws.com";

describe("CodeArtifactClient", () => {
  test("defaults to the regional base URL and resolves paths same-origin", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/domain")).toBe(`${BASE}/v1/domain`);
    expect(resolveSameOrigin(BASE, "/v1/repositories")).toBe(`${BASE}/v1/repositories`);
  });

  test("createDomain POSTs the body and serializes the domain query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ domain: { name: "my-domain" } }));
    const client = new CodeArtifactClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createDomain(
      { domain: "my-domain" },
      { encryptionKey: "alias/aws/codeartifact" }
    );

    expect((res.domain as JsonObject).name).toBe("my-domain");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/domain?domain=my-domain`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ encryptionKey: "alias/aws/codeartifact" });
  });

  test("describePackage sends namespace and format as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ package: { name: "ui" } }));
    const client = new CodeArtifactClient({ fetch });

    await client.describePackage({
      domain: "my-domain",
      "domain-owner": "123456789012",
      repository: "my-repo",
      format: "npm",
      namespace: "vue",
      package: "ui",
    });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/v1/package?domain=my-domain&domain-owner=123456789012&repository=my-repo&format=npm&namespace=vue&package=ui`
    );
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("publishPackageVersion forwards the SHA256 as a header, not a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Published" }));
    const client = new CodeArtifactClient({ fetch });
    const sha = "a".repeat(64);

    await client.publishPackageVersion(
      {
        domain: "my-domain",
        repository: "my-repo",
        format: "generic",
        package: "pkg",
        version: "1.0.0",
        asset: "asset.bin",
        "x-amz-content-sha256": sha,
        unfinished: true,
      },
      { assetContent: "payload" }
    );

    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Content-Sha256")).toBe(sha);
    expect(call.url).toBe(
      `${BASE}/v1/package/version/publish?domain=my-domain&repository=my-repo&format=generic&package=pkg&version=1.0.0&asset=asset.bin&unfinished=true`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ assetContent: "payload" });
  });

  test("getAuthorizationToken sends numeric duration and omits undefined parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ authorizationToken: "tok" }));
    const client = new CodeArtifactClient({ fetch });

    await client.getAuthorizationToken({ domain: "my-domain", duration: 3600 });

    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/authorization-token?domain=my-domain&duration=3600`);
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("deleteRepository issues a DELETE without a body and returns undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CodeArtifactClient({ fetch });

    const res = await client.deleteRepository({ domain: "my-domain", repository: "my-repo" });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/repository?domain=my-domain&repository=my-repo`);
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("listTagsForResource keeps the resource ARN as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [] }));
    const client = new CodeArtifactClient({ fetch });
    const arn = "arn:aws:codeartifact:us-east-1:123456789012:domain/my-domain";

    await client.listTagsForResource({ resourceArn: arn });

    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/tags?resourceArn=${encodeURIComponent(arn)}`);
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ domain: { name: "my-domain" } });
    });
    const client = new CodeArtifactClient({ fetch, maxRetries: 2 });

    const res = await client.describeDomain({ domain: "my-domain" });

    expect((res.domain as JsonObject).name).toBe("my-domain");
    expect(calls).toHaveLength(2);
  });

  test("throws CodeArtifactApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new CodeArtifactClient({ fetch });

    let caught: unknown;
    try {
      await client.describeRepository({ domain: "my-domain", repository: "my-repo" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeArtifactApiError);
    expect((caught as CodeArtifactApiError).status).toBe(400);
    expect(((caught as CodeArtifactApiError).body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeArtifactClient({ fetch, maxRetries: 1 });

    await expect(client.describeDomain({ domain: "my-domain" })).rejects.toBeInstanceOf(
      CodeArtifactApiError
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
    const client = new CodeArtifactClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeDomain({ domain: "my-domain" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("invoke rejects unknown operation ids without touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeArtifactClient({ fetch });

    await expect(client.invoke("NoSuchOperation")).rejects.toThrow(/unknown operation/);
    expect(calls).toHaveLength(0);
  });

  test("every declared endpoint path stays on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(new URL(client.buildUrl(buildPath(endpoint.path))).origin).toBe(BASE);
    }
  });

  test("appendQuery and buildPath handle edge cases", () => {
    expect(appendQuery("/a", {})).toBe("/a");
    expect(appendQuery("/a", { b: undefined })).toBe("/a");
    expect(appendQuery("/a?x=0", { b: "1" })).toBe("/a?x=0&b=1");
    expect(buildPath("/a")).toBe("/a");
    expect(buildPath("/a#b&c", { b: "1", c: undefined })).toBe("/a?b=1");
    expect(buildPath("/a#b&c", { c: 2 })).toBe("/a?c=2");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 38 unique operations with matching operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(38);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(38);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/v1/")).toBe(true);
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
    expect(findTool("DescribeDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeDomain")?.inputSchema.safeParse({ domain: "my-domain" }).success).toBe(
      true
    );
    expect(
      findTool("DescribeDomain")?.inputSchema.safeParse({ domain: "Bad_Domain" }).success
    ).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("DeletePackage")?.inputSchema.safeParse({ domain: "my-domain" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ packages: [{ package: "webpack" }], nextToken: "t1" })
    );
    const client = new CodeArtifactClient({ fetch });

    const res = await callTool(
      "ListPackages",
      { domain: "my-domain", repository: "my-repo", maxResults: 2 },
      client
    );

    expect((res as JsonObject).nextToken).toBe("t1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/v1/packages?domain=my-domain&repository=my-repo&max-results=2`
    );
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeArtifactClient({ fetch });

    await expect(callTool("DescribePackageVersion", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
