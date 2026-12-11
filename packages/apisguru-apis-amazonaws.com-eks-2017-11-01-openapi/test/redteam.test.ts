import { describe, expect, test } from "bun:test";
import { EksClient, EksApiError, createClient, type JsonObject, type TagMap } from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
import {
  assertSafeHeader,
  guardToolInput,
  redactSecrets,
  sanitizeJson,
  serializeJson,
} from "../src/security";
import { hardenedSchemaFor } from "../src/guard";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://eks.us-east-1.amazonaws.com";
const BEARER = "Bearer super-secret-token-value";

type FetchImpl = typeof globalThis.fetch;

function recordingFetch(responder: () => Response): { fetch: FetchImpl; urls: string[] } {
  const urls: string[] = [];
  const impl = async (input: string | URL | Request): Promise<Response> => {
    urls.push(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
    return responder();
  };
  return { fetch: impl as FetchImpl, urls };
}

function hangingFetch(): FetchImpl {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
  return impl as FetchImpl;
}

function deepPayload(depth: number): unknown {
  let node: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

function bigTags(): TagMap {
  const tags: TagMap = {};
  for (let i = 0; i < 40; i += 1) {
    tags[`k${i}`] = "x".repeat(10_000);
  }
  return tags;
}

describe("red team: SSRF and origin override", () => {
  test("protocol-relative and backslash paths cannot escape the service origin", () => {
    expect(resolveSameOrigin(BASE, "/clusters")).toBe(`${BASE}/clusters`);
    expect(() => resolveSameOrigin(BASE, "//169.254.169.254/latest/meta-data")).toThrow(
      /foreign origin/
    );
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/clusters\r\nHost: evil.example.com")).toThrow(
      /foreign origin/
    );
  });

  test("a hostile path parameter stays on origin instead of overriding it", () => {
    const client = createClient();
    const url = new URL(client.buildUrl(fillPath("/clusters/{name}", { name: "//evil.test" })));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/clusters/%2F%2Fevil.test");
  });
});

describe("red team: path traversal", () => {
  test("raw, encoded and mixed dot-segment payloads are refused", () => {
    expect(encodePathParam("my-cluster")).toBe("my-cluster");
    for (const payload of ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "..\\admin", "a/../b"]) {
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter/);
    }
  });

  test("a traversal payload never reaches the transport", async () => {
    const { fetch, urls } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new EksClient({ fetch });
    await expect(
      client.invoke("DescribeCluster", { pathParams: { name: "../../admin" } })
    ).rejects.toThrow(/Unsafe path parameter/);
    expect(urls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("sanitizeJson drops __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse(
      '{"name":"c1","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as Record<string, unknown>;
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["name"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(serializeJson(hostile)).toBe('{"name":"c1"}');
  });

  test("guardToolInput rejects a polluting MCP payload before Zod runs", () => {
    const hostile = JSON.parse('{"__proto__":{"admin":true}}') as JsonObject;
    expect(() => guardToolInput(hostile)).toThrow(/forbidden key/);
    expect(hardenedSchemaFor("DescribeCluster").safeParse(hostile).success).toBe(false);
    expect(hardenedSchemaFor("DescribeCluster").safeParse({ name: "c1" }).success).toBe(true);
  });
});

describe("red team: CRLF and header injection", () => {
  test("header values containing CR, LF or NUL are refused", () => {
    expect(() => assertSafeHeader("X-Amz-Security-Token", "a\r\nX-Injected: 1")).toThrow(
      /header injection/
    );
    expect(() => assertSafeHeader("X-Bad Name", "ok")).toThrow(/Invalid header name/);
    expect(() => new EksClient({ headers: { Authorization: `${BEARER}\r\nX-Evil: 1` } })).toThrow(
      /header injection/
    );
  });

  test("per-request headers and query values cannot split the request", async () => {
    const { fetch } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new EksClient({ fetch });
    await expect(
      client.invoke("DescribeCluster", {
        pathParams: { name: "c1" },
        headers: { "X-Custom": "v\nX-Evil: 1" },
      })
    ).rejects.toThrow(/header injection/);
    await expect(
      client.invoke("ListClusters", { query: { nextToken: "t\r\nX-Evil: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(() => appendQuery("/clusters", { nextToken: "a\nb" })).toThrow(/control characters/);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("deeply nested input is rejected at a bounded depth", () => {
    const deep = { name: "c1", extra: deepPayload(400) } as JsonObject;
    expect(() => guardToolInput(deep)).toThrow(/nesting depth/);
    expect(hardenedSchemaFor("DescribeCluster").safeParse(deep).success).toBe(false);
    expect(hardenedSchemaFor("DescribeCluster").safeParse({ name: "c1" }).success).toBe(true);
  });

  test("oversized strings and bodies are rejected quickly", async () => {
    const huge = "a".repeat(200_000);
    expect(() => guardToolInput({ name: "c1", extra: huge })).toThrow(/maximum size/);
    expect(hardenedSchemaFor("DescribeCluster").safeParse({ name: "c1", extra: huge }).success).toBe(
      false
    );
    expect(findTool("DescribeCluster")?.inputSchema.safeParse({ name: huge }).success).toBe(false);

    const { fetch, urls } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new EksClient({ fetch });
    await expect(
      client.invoke("CreateCluster", {
        body: {
          name: "c1",
          roleArn: "arn:aws:iam::1:role/r",
          resourcesVpcConfig: {},
          tags: bigTags(),
        },
      })
    ).rejects.toThrow(/maximum serialized size/);
    expect(urls).toHaveLength(0);
  });
});

describe("red team: credential leakage and concurrent aborts", () => {
  test("error messages never echo the bearer token", async () => {
    const { fetch } = recordingFetch(
      () => new Response(JSON.stringify({ message: `denied for ${BEARER}` }), { status: 403 })
    );
    const client = new EksClient({ fetch, headers: { Authorization: BEARER }, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.invoke("DescribeCluster", { pathParams: { name: "c1" } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(EksApiError);
    const message = (caught as EksApiError).message;
    expect(message).not.toContain("super-secret-token-value");
    expect(message).toContain("403");
    expect(redactSecrets(`Authorization: ${BEARER}`)).not.toContain("super-secret-token-value");
    expect(redactSecrets("key [REDACTED-1]")).not.toContain("[REDACTED-2]");
  });

  test("concurrent requests each abort independently without leaking state", async () => {
    const client = new EksClient({ fetch: hangingFetch(), maxRetries: 0, timeoutMs: 5 });
    const results = await Promise.allSettled([
      client.invoke("DescribeCluster", { pathParams: { name: "c1" } }),
      client.invoke("DescribeCluster", { pathParams: { name: "c2" } }),
      client.invoke("DescribeCluster", { pathParams: { name: "c3" } }),
      client.invoke("DescribeCluster", { pathParams: { name: "c4" } }),
    ]);
    expect(results.every((result) => result.status === "rejected")).toBe(true);
  });

  test("the guarded dispatcher refuses hostile input before any network call", async () => {
    const { fetch, urls } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new EksClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    await expect(callTool("DescribeCluster", hostile, client)).rejects.toThrow();
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
