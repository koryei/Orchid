import { describe, expect, test } from "bun:test";
import {
  CloudFrontClient,
  SDK_ENDPOINTS,
  SDK_OPERATIONS,
  appendQuery,
  buildOperationHeaders,
  buildOperationPath,
  checkSafeJson,
  findOperation,
  redactSecrets,
  resolveSameOrigin,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const BASE = "https://cloudfront.amazonaws.com";

function mockFetch(response: () => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("operation table details", () => {
  test("path placeholders are declared as required path parameters in order", () => {
    const op = findOperation("GetInvalidation2020_05_31");
    expect(op?.params).toEqual([
      { name: "DistributionId", in: "path", required: true },
      { name: "Id", in: "path", required: true },
    ]);
    expect(op?.hasBody).toBe(false);
  });

  test("required header parameters are marked and conditional ones are optional", () => {
    const publish = findOperation("PublishFunction2020_05_31");
    expect(publish?.params).toEqual([
      { name: "Name", in: "path", required: true },
      { name: "If-Match", in: "header", required: true },
    ]);
    const remove = findOperation("DeletePublicKey2020_05_31");
    expect(remove?.params).toEqual([
      { name: "Id", in: "path", required: true },
      { name: "If-Match", in: "header", required: false },
    ]);
  });

  test("fragment-named query parameters are declared", () => {
    const op = findOperation("ListConflictingAliases2020_05_31");
    expect(op?.params.map((p) => `${p.name}:${p.in}:${p.required}`)).toEqual([
      "DistributionId:query:true",
      "Alias:query:true",
      "Marker:query:false",
      "MaxItems:query:false",
    ]);
  });

  test("body flag follows the documented request body", () => {
    const withBody = SDK_OPERATIONS.filter((op) => op.hasBody);
    expect(withBody.length).toBeGreaterThan(10);
    expect(findOperation("CreateDistribution2020_05_31")?.hasBody).toBe(true);
    expect(findOperation("ListDistributions2020_05_31")?.hasBody).toBe(false);
  });

  test("every operation id is unique and every path starts with the API version", () => {
    for (const op of SDK_OPERATIONS) {
      expect(op.path.startsWith("/2020-05-31/")).toBe(true);
      expect(findOperation(op.operationId)).toBe(op);
    }
    expect(findOperation("Missing2020_05_31")).toBeUndefined();
  });
});

describe("request building", () => {
  test("optional parameters are omitted and required ones enforced", () => {
    const op = findOperation("GetDistribution2020_05_31");
    if (op === undefined) throw new Error("operation missing");
    expect(buildOperationPath(op, { Id: "D1" })).toBe("/2020-05-31/distribution/D1");
    expect(buildOperationPath(op, { Id: "D 1" })).toBe("/2020-05-31/distribution/D%201");
    expect(() => buildOperationPath(op, {})).toThrow(/missing required parameter: Id/);
  });

  test("required query parameters must be supplied", () => {
    const op = findOperation("ListTagsForResource2020_05_31");
    if (op === undefined) throw new Error("operation missing");
    expect(() => buildOperationPath(op, {})).toThrow(/missing required parameter: Resource/);
    expect(buildOperationPath(op, { Resource: "arn:aws:cloudfront::1:distribution/D1" })).toBe(
      "/2020-05-31/tagging?Resource=arn%3Aaws%3Acloudfront%3A%3A1%3Adistribution%2FD1#Resource"
    );
  });

  test("header parameters are collected and required ones enforced", () => {
    const op = findOperation("UpdateFunction2020_05_31");
    if (op === undefined) throw new Error("operation missing");
    expect(() => buildOperationHeaders(op, { Name: "fn" })).toThrow(
      /missing required parameter: If-Match/
    );
    expect(buildOperationHeaders(op, { Name: "fn", "If-Match": "e1" })).toEqual({
      "If-Match": "e1",
    });
    const optional = findOperation("DeletePublicKey2020_05_31");
    if (optional === undefined) throw new Error("operation missing");
    expect(buildOperationHeaders(optional, { Id: "K1" })).toEqual({});
  });

  test("appendQuery rejects unsafe names and keeps fragments last", () => {
    expect(appendQuery("/a", { b: false })).toBe("/a?b=false");
    expect(appendQuery("/a#H", { b: 0 })).toBe("/a?b=0#H");
    expect(() => appendQuery("/a", { "bad name": "1" })).toThrow(/invalid query parameter name/);
    const hostile = JSON.parse('{"__proto__":"1"}') as Record<string, string>;
    expect(() => appendQuery("/a", hostile)).toThrow(/invalid query parameter name/);
  });

  test("resolveSameOrigin rejects control characters and foreign origins", () => {
    expect(() => resolveSameOrigin(BASE, "/a\u0000b")).toThrow(/control characters/);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/2020-05-31/distribution")).toBe(
      `${BASE}/2020-05-31/distribution`
    );
  });
});

describe("hardening", () => {
  test("checkSafeJson accepts bounded payloads and rejects abuse shapes", () => {
    expect(checkSafeJson({ a: [1, "two", true, null] })).toBeNull();
    expect(checkSafeJson({ a: { b: { c: 1 } } })).toBeNull();
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 20; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    expect(checkSafeJson(deep)).toMatch(/nesting depth/);
    expect(checkSafeJson(JSON.parse('{"constructor":1}') as unknown)).toMatch(/forbidden key/);
    const shared = { x: 1 };
    expect(checkSafeJson({ a: shared, b: shared })).toMatch(/repeated or cyclic/);
    expect(checkSafeJson(1)).toBeNull();
  });

  test("redactSecrets masks credential material", () => {
    const masked = redactSecrets("authorization: Bearer supersecrettoken");
    expect(masked).toContain("[REDACTED]");
    expect(masked).not.toContain("supersecrettoken");
    expect(redactSecrets("signature=deadbeef")).toBe("signature=[REDACTED]");
    expect(redactSecrets("plain text")).toBe("plain text");
  });
});

describe("client behaviour", () => {
  test("rejects an unknown operation and a body on a bodyless operation", async () => {
    const { fetch } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new CloudFrontClient({ fetch });
    await expect(client.call({ operationId: "Nope2020_05_31" })).rejects.toThrow(
      /unknown operation/
    );
    await expect(
      client.call({ operationId: "GetDistribution2020_05_31", params: { Id: "D1" }, body: {} })
    ).rejects.toThrow(/does not accept a request body/);
  });

  test("rejects unsafe default headers at construction", () => {
    expect(() => new CloudFrontClient({ headers: { Host: "evil.example.com" } })).toThrow(
      /may not be overridden/
    );
    expect(() => new CloudFrontClient({ headers: { "X-Test": "a\r\nb" } })).toThrow(
      /control characters/
    );
  });

  test("rejects oversized response bodies", async () => {
    const { fetch } = mockFetch(
      () => new Response("x".repeat(64), { status: 200, headers: { "content-length": "64" } })
    );
    const client = new CloudFrontClient({ fetch, maxBodyBytes: 8 });
    await expect(client.call({ operationId: "ListDistributions2020_05_31" })).rejects.toThrow(
      /exceeds 8 bytes/
    );
  });

  test("returns raw text when a successful response is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<ok/>", { status: 200 }));
    const client = new CloudFrontClient({ fetch });
    const res = await client.call<string>({ operationId: "ListDistributions2020_05_31" });
    expect(res).toBe("<ok/>");
  });

  test("uses a cached token without refreshing", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new CloudFrontClient({
      fetch,
      tokenProvider: {
        getToken: () => "cached",
        refresh: async () => {
          refreshes += 1;
          return "fresh";
        },
      },
    });
    await client.call({ operationId: "ListKeyGroups2020_05_31" });
    expect(refreshes).toBe(0);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer cached");
  });

  test("rejects an empty refreshed token", async () => {
    const { fetch } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new CloudFrontClient({
      fetch,
      tokenProvider: { getToken: () => undefined, refresh: async () => "" },
    });
    await expect(client.call({ operationId: "ListKeyGroups2020_05_31" })).rejects.toThrow(
      /empty token/
    );
  });

  test("honours a custom base URL and strips trailing slashes", () => {
    const client = new CloudFrontClient({ baseUrl: "https://proxy.example.com/" });
    expect(client.buildUrl("/2020-05-31/distribution")).toBe(
      "https://proxy.example.com/2020-05-31/distribution"
    );
  });
});

describe("MCP tools", () => {
  test("every endpoint row produced exactly one tool", () => {
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual(SDK_ENDPOINTS.map((e) => e.operationId));
  });

  test("required header and query parameters are enforced by the schema", () => {
    const publish = findTool("PublishFunction2020_05_31")?.inputSchema;
    expect(publish?.safeParse({ Name: "fn" }).success).toBe(false);
    expect(publish?.safeParse({ Name: "fn", "If-Match": "e1" }).success).toBe(true);
    const tags = findTool("ListTagsForResource2020_05_31")?.inputSchema;
    expect(tags?.safeParse({}).success).toBe(false);
    expect(tags?.safeParse({ Resource: "arn:aws:cloudfront::1:x" }).success).toBe(true);
  });

  test("bodyless tools reject an unexpected body field", () => {
    const schema = findTool("GetDistribution2020_05_31")?.inputSchema;
    expect(schema?.safeParse({ Id: "D1", body: {} }).success).toBe(false);
  });

  test("query values accept numbers and booleans but not objects", () => {
    const schema = findTool("ListDistributions2020_05_31")?.inputSchema;
    expect(schema?.safeParse({ MaxItems: 5 }).success).toBe(true);
    expect(schema?.safeParse({ MaxItems: { a: 1 } }).success).toBe(false);
    expect(schema?.safeParse({ Marker: "m\r\n" }).success).toBe(false);
  });

  test("handler rejects an invalid body before the network", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new CloudFrontClient({ fetch });
    await expect(
      callTool("CreateCachePolicy2020_05_31", { body: "not an object" }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("handler forwards query parameters of a fragment operation", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new CloudFrontClient({ fetch });
    await callTool(
      "ListConflictingAliases2020_05_31",
      { DistributionId: "D1", Alias: "a.example.com", MaxItems: "3" },
      client
    );
    expect(calls[0]?.url).toBe(
      `${BASE}/2020-05-31/conflicting-alias?DistributionId=D1&Alias=a.example.com&MaxItems=3#DistributionId&Alias`
    );
  });

  test("descriptions name the operation, method and parameters", () => {
    const tool = findTool("GetInvalidation2020_05_31");
    expect(tool?.description).toContain(
      "GET /2020-05-31/distribution/{DistributionId}/invalidation/{Id}"
    );
    expect(tool?.description).toContain("DistributionId (path)");
    expect(findTool("CreateCachePolicy2020_05_31")?.description).toContain("request body");
  });
});
