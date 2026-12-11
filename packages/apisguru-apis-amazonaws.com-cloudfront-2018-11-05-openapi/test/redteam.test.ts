import { describe, expect, test } from "bun:test";
import {
  CloudFrontApiError,
  CloudFrontClient,
  DEFAULT_BASE_URL,
  appendQuery,
  createClient,
  resolveSameOrigin,
  toXml,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";
import { MAX_DEPTH, MAX_STRING_LENGTH, SingleFlight, redactSecrets } from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall) => Response | Promise<Response>): {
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

function deepObject(depth: number): unknown {
  let node: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    node = { Node: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and absolute origin overrides", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(new URL(client.buildUrl("/2018-11-05/distribution")).origin).toBe(DEFAULT_BASE_URL);
    expect(resolveSameOrigin(DEFAULT_BASE_URL, "/2018-11-05/distribution")).toBe(
      `${DEFAULT_BASE_URL}/2018-11-05/distribution`
    );
  });

  test("refuses dot-segment escapes out of the service root", () => {
    const client = createClient();
    expect(() => client.buildUrl("/2018-11-05/../../admin")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/2018-11-05/%2e%2e/%2e%2e/admin")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/2018-11-05/%252e%252e/admin")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/2018-11-05/distribution\r\nHost: evil.example.com")).toThrow(
      /foreign origin/
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses encoded slashes and dot segments in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({ fetch });

    await expect(client.getDistribution("..%2F..%2Fadmin")).rejects.toThrow(
      /Unsafe path parameter: Id/
    );
    await expect(client.getDistribution("..")).rejects.toThrow(/Unsafe path parameter: Id/);
    await expect(client.getDistribution("a%2e%2e/b")).rejects.toThrow(/Unsafe path parameter: Id/);
    await expect(client.getDistribution("a\r\nHost: evil")).rejects.toThrow(
      /Unsafe path parameter: Id/
    );
    expect(calls).toHaveLength(0);
  });

  test("still encodes a legal identifier containing a slash", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({ fetch });

    await client.getDistribution("E/1");

    expect(calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/2018-11-05/distribution/E%2F1`);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in XML payloads", () => {
    const polluted = JSON.parse('{"DistributionConfig":{"__proto__":{"isAdmin":true}}}');
    expect(() => toXml(polluted)).toThrow(/unsafe XML element name/);

    const nested = JSON.parse(
      '{"DistributionConfig":{"constructor":{"prototype":{"isAdmin":true}}}}'
    );
    expect(() => toXml(nested)).toThrow(/unsafe XML element name/);

    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("refuses prototype keys smuggled through query parameters", () => {
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => appendQuery("/2018-11-05/distribution", query)).toThrow(/unsafe query parameter/);
    expect(({} as Record<string, unknown>)["x"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in constructor headers", () => {
    expect(() => new CloudFrontClient({ headers: { Accept: "text/xml\r\nX-Injected: 1" } })).toThrow(
      /Unsafe header value for Accept/
    );
  });

  test("refuses CRLF and invalid names in per-request headers", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({ fetch });

    await expect(
      client.getDistribution("E1", { headers: { "If-Match": "etag\r\nX-Injected: 1" } })
    ).rejects.toThrow(/Unsafe header value for If-Match/);
    await expect(client.getDistribution("E1", { headers: { "Bad Name": "value" } })).rejects.toThrow(
      /Unsafe header name/
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: oversized and deeply nested payloads", () => {
  test("refuses documents deeper than the limit", () => {
    expect(() => toXml(deepObject(MAX_DEPTH + 5))).toThrow(/maximum allowed depth/);
    expect(toXml(deepObject(3))).toBe("<Node><Node><Node>leaf</Node></Node></Node>");
  });

  test("refuses oversized strings and node bombs", () => {
    expect(() => toXml({ Note: "a".repeat(MAX_STRING_LENGTH + 1) })).toThrow(/oversized string/);
    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 4000; i += 1) {
      wide[`K${i}`] = i;
    }
    expect(() => toXml(wide)).toThrow(/node count/);
  });

  test("Zod MCP schemas reject oversized ARNs without catastrophic backtracking", () => {
    const tool = findTool("ListTagsForResource2018_11_05");
    const hostile = `arn:aws:cloudfront::123456789012:${"a".repeat(100_000)}`;
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ Resource: hostile });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts credentials from API error messages and bodies", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("denied Authorization: Bearer super-secret-token", {
          status: 401,
          headers: { "Content-Type": "text/xml" },
        })
    );
    const client = new CloudFrontClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getDistribution("E1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    const apiError = caught as CloudFrontApiError;
    expect(apiError.message).not.toContain("super-secret-token");
    expect(String(apiError.body)).not.toContain("super-secret-token");
    expect(redactSecrets("x-amz-security-token: abc123")).not.toContain("abc123");
  });

  test("collapses a concurrent refresh race into one token mint", async () => {
    const single = new SingleFlight<string>();
    let mints = 0;
    const refresh = async (): Promise<string> => {
      mints += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${mints}`;
    };

    const results = await Promise.all([
      single.run(refresh),
      single.run(refresh),
      single.run(refresh),
      single.run(refresh),
    ]);

    expect(mints).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(await single.run(refresh)).toBe("token-2");
  });
});

describe("redteam: MCP handler neutralises hostile input", () => {
  test("callTool refuses prototype pollution and header injection before the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<x/>"));
    const client = new CloudFrontClient({ fetch });

    const polluted = JSON.parse('{"body":{"Tags":{"__proto__":{"isAdmin":true}}}}');
    await expect(callTool("CreateDistribution2018_11_05", polluted, client)).rejects.toThrow(
      /unsafe XML element name/
    );

    await expect(callTool("GetDistribution2018_11_05", { Id: "E1" }, client)).resolves.toBe("<x/>");

    await expect(
      callTool(
        "DeleteDistribution2018_11_05",
        { Id: "E1", "If-Match": "etag\r\nX-Injected: 1" },
        client
      )
    ).rejects.toThrow(/Unsafe header value/);

    expect(calls).toHaveLength(1);
  });
});
