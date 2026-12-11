import { describe, expect, test } from "bun:test";
import {
  CloudFrontClient,
  appendQuery,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
  type QueryParams,
} from "../src/client";

const BASE = "https://cloudfront.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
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
    return new Response("<Distribution/>", {
      status: 200,
      headers: { "Content-Type": "text/xml" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function parsed(json: string): Record<string, unknown> {
  const value: unknown = JSON.parse(json);
  if (value === null || typeof value !== "object") {
    throw new Error("expected a JSON object");
  }
  return value as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and userinfo origin overrides", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/@evil.example.com/steal")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/2018-06-18/distribution")).toBe(
      `${BASE}/2018-06-18/distribution`
    );
  });

  test("an absolute URL in a path parameter stays encoded on the service origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });

    await client.getDistribution("https://evil.example.com/steal?x=1");

    const call = calls[0];
    expect(call).toBeDefined();
    const url = new URL(String(call?.url));
    expect(url.origin).toBe(BASE);
    expect(url.hostname).toBe("cloudfront.amazonaws.com");
    expect(String(call?.url)).not.toContain("evil.example.com/steal");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded traversal, backslashes and control characters", () => {
    const hostile = [
      "../secret",
      "a/../../b",
      "..%2Fsecret",
      "%2e%2e%2fsecret",
      "%252e%252e%252fsecret",
      "..\\secret",
      "a\u0000b",
      "a\r\nb",
    ];
    for (const value of hostile) {
      expect(() => fillPath("/2018-06-18/distribution/{Id}", { Id: value })).toThrow();
    }
    expect(fillPath("/2018-06-18/distribution/{Id}", { Id: "EDFDVBD632BHDS5" })).toBe(
      "/2018-06-18/distribution/EDFDVBD632BHDS5"
    );
  });

  test("rejects malformed percent encoding and oversized values", () => {
    expect(() => fillPath("/x/{Id}", { Id: "%zz" })).toThrow(/Malformed path parameter/);
    expect(() => fillPath("/x/{Id}", { Id: "a".repeat(2048) })).toThrow(/Invalid path parameter/);
    expect(() => fillPath("/x/{Id}", { Id: "" })).toThrow(/Invalid path parameter/);
  });

  test("the client refuses a traversal payload before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });

    await expect(client.getDistribution("../../etc/passwd")).rejects.toThrow(
      /unsafe path parameter/
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("query parameters with __proto__ or constructor are refused", () => {
    const protoQuery = parsed('{"__proto__":"polluted"}') as unknown as QueryParams;
    expect(() => appendQuery("/x", protoQuery)).toThrow(/unsafe query parameter/);
    const ctorQuery = parsed('{"constructor":"polluted"}') as unknown as QueryParams;
    expect(() => appendQuery("/x", ctorQuery)).toThrow(/unsafe query parameter/);
    const protoNested = parsed('{"a":{"__proto__":{"polluted":true}}}') as unknown as QueryParams;
    expect(() => appendQuery("/x", protoNested)).toThrow();
  });

  test("JSON bodies with __proto__ or constructor.prototype are refused and pollute nothing", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });

    const direct = parsed('{"__proto__":{"polluted":true}}') as JsonObject;
    await expect(client.createDistribution(direct)).rejects.toThrow(/unsafe payload key/);

    const nested = parsed('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as JsonObject;
    await expect(client.createDistribution(nested)).rejects.toThrow(/unsafe payload key/);

    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(probe, "polluted")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("constructor and per-request headers with CRLF are refused", async () => {
    const { fetch, calls } = mockFetch();
    expect(() => {
      new CloudFrontClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } });
    }).toThrow(/Invalid header value/);

    const client = new CloudFrontClient({ fetch });
    await expect(
      client.getDistribution("E1", { headers: { "X-Test": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(/Invalid header value/);
    expect(calls).toHaveLength(0);
  });

  test("header names must be tokens and If-Match cannot carry CRLF", () => {
    const { fetch } = mockFetch();
    expect(() => {
      new CloudFrontClient({ fetch, headers: { "X Bad": "1" } });
    }).toThrow(/Invalid header name/);

    const client = new CloudFrontClient({ fetch });
    expect(() => {
      void client.deleteDistribution("E1", "etag\r\nX-Injected: 1");
    }).toThrow(/Invalid header value/);
  });
});
