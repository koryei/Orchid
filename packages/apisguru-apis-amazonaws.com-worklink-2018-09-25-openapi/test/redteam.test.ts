import { describe, expect, test } from "bun:test";
import {
  WorklinkApiError,
  WorklinkClient,
  type CreateFleetRequest,
  type JsonObject,
} from "../src/client";
import { callTool, findTool, isValidDomainName } from "../src/mcp";
import { appendQuery } from "../src/query";
import {
  MAX_INPUT_DEPTH,
  MAX_STRING_LENGTH,
  SingleFlightCredentials,
  UnsafeInputError,
  assertBounded,
  assertSafeHeader,
  isSafeKey,
  redactMessage,
  redactSecrets,
  sanitizePayload,
} from "../src/security";
import { resolveSameOrigin } from "../src/url";

const BASE = "https://worklink.us-east-1.amazonaws.com";
const FLEET_ARN = "arn:aws:worklink:us-east-1:123456789012:fleet/abcdef0123456789";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(body: unknown = {}, status = 200): {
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
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative and backslash origin overrides", () => {
    const client = new WorklinkClient({ fetch: mockFetch().fetch });
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("file:///etc/passwd")).toThrow(/foreign origin/);
    expect(new URL(resolveSameOrigin(BASE, "/@evil.example.com/x")).origin).toBe(BASE);
    expect(client.buildUrl("/listFleets")).toBe(`${BASE}/listFleets`);
  });

  test("keeps origin locked when a path parameter smuggles a host", async () => {
    const { fetch, calls } = mockFetch({ Tags: {} });
    const client = new WorklinkClient({ fetch });
    await client.listTagsForResource("https://evil.example.com/");
    expect(calls).toHaveLength(1);
    const recorded = calls[0];
    expect(recorded === undefined ? "" : new URL(recorded.url).origin).toBe(BASE);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments in raw and percent-encoded form", () => {
    expect(() => resolveSameOrigin(BASE, "/tags/../../admin")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/tags/%2e%2e/%2e%2e/admin")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/tags/..%2fadmin")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/a/./b")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/%zz")).toThrow(UnsafeInputError);
    expect(resolveSameOrigin(BASE, "/listFleets")).toBe(`${BASE}/listFleets`);
  });

  test("refuses traversal supplied through a path parameter", async () => {
    const { fetch, calls } = mockFetch({});
    const client = new WorklinkClient({ fetch });
    await expect(client.listTagsForResource("../../admin")).rejects.toBeInstanceOf(
      UnsafeInputError
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects control characters in query parameters", () => {
    expect(() => appendQuery("/listFleets", { NextToken: "a\r\nX-Injected: 1" })).toThrow(
      UnsafeInputError
    );
    expect(appendQuery("/listFleets", { MaxResults: 5 })).toBe("/listFleets?MaxResults=5");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses gadget keys before they reach the network", async () => {
    const { fetch, calls } = mockFetch({});
    const client = new WorklinkClient({ fetch });
    const hostile = JSON.parse(
      '{"FleetName":"acme-fleet","__proto__":{"polluted":true}}'
    ) as CreateFleetRequest;

    await expect(client.createFleet(hostile)).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("sanitizePayload copies without touching Object.prototype", () => {
    expect(() => sanitizePayload(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(
      UnsafeInputError
    );
    expect(() => sanitizePayload(JSON.parse('{"a":{"constructor":{"prototype":1}}}'))).toThrow(
      UnsafeInputError
    );
    const clean = sanitizePayload({ a: { b: [1, 2] } });
    expect(clean).toEqual({ a: { b: [1, 2] } });
    expect(isSafeKey("__proto__")).toBe(false);
    expect(isSafeKey("constructor")).toBe(false);
    expect(isSafeKey("FleetArn")).toBe(true);
  });

  test("tag map schema rejects gadget tag keys and callTool bounds raw input", async () => {
    const tagResource = findTool("TagResource");
    expect(tagResource).toBeDefined();
    expect(
      tagResource?.inputSchema.safeParse({ ResourceArn: FLEET_ARN, Tags: { constructor: "x" } })
        .success
    ).toBe(false);
    expect(
      tagResource?.inputSchema.safeParse({ ResourceArn: FLEET_ARN, Tags: { team: "platform" } })
        .success
    ).toBe(true);

    const hostile = JSON.parse('{"MaxResults":1,"__proto__":{"polluted":true}}') as JsonObject;
    await expect(callTool("ListFleets", hostile)).rejects.toThrow(/unsafe object key/i);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses header values containing CR, LF or NUL", () => {
    expect(() => assertSafeHeader("X-Test", "value\r\nX-Injected: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Test", "value\nX-Injected: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Test", "value\u0000")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("Bad Header", "value")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("Authorization", "Bearer abc")).not.toThrow();
  });

  test("client refuses injected default and per-call headers", async () => {
    expect(
      () =>
        new WorklinkClient({
          fetch: mockFetch().fetch,
          headers: { "X-Amz-Security-Token": "session\r\nX-Injected: 1" },
        })
    ).toThrow(UnsafeInputError);

    const { fetch, calls } = mockFetch({});
    const client = new WorklinkClient({ fetch });
    await expect(
      client.createFleet({ FleetName: "acme-fleet" }, { headers: { "X-Extra": "a\nb" } })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("domain validation stays linear on adversarial input", () => {
    const hostile = `${"a-".repeat(100)}.com`;
    const start = Date.now();
    for (let i = 0; i < 2000; i += 1) {
      expect(isValidDomainName(hostile)).toBe(false);
    }
    expect(Date.now() - start).toBeLessThan(1000);
    expect(isValidDomainName("www.example.com")).toBe(true);
    expect(isValidDomainName(`${"a".repeat(64)}.com`)).toBe(false);
    expect(isValidDomainName(`${"a.".repeat(200)}com`)).toBe(false);
  });

  test("rejects oversized strings and deeply nested payloads", () => {
    expect(() => assertBounded("x".repeat(MAX_STRING_LENGTH + 1))).toThrow(UnsafeInputError);

    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < MAX_INPUT_DEPTH + 5; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertBounded(deep)).toThrow(UnsafeInputError);

    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 5000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertBounded(wide)).toThrow(UnsafeInputError);
  });

  test("MCP schemas reject pathological but well-shaped payloads", async () => {
    await expect(
      callTool("AssociateDomain", {
        FleetArn: FLEET_ARN,
        DomainName: "a-.example.com",
        AcmCertificateArn: "arn",
      })
    ).rejects.toThrow(/rejected input/);
    await expect(callTool("ListFleets", { MaxResults: 10_000_000 })).rejects.toThrow(
      /rejected input/
    );
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error bodies and messages never expose credentials", () => {
    const apiError = new WorklinkApiError("HTTP 403 for CreateFleet", 403, {
      message: "denied for Bearer abcdefghijklmnop",
      Authorization: "Bearer abcdefghijklmnop",
    });
    const serialized = JSON.stringify({ body: apiError.body, message: apiError.message });
    expect(serialized).not.toContain("abcdefghijklmnop");
    expect(serialized).toContain("[REDACTED]");
    expect(redactMessage("token=Bearer abcdefghijklmnop")).not.toContain("abcdefghijklmnop");
    expect(redactSecrets({ access_token: "secret-value" })).toEqual({
      access_token: "[REDACTED]",
    });
  });

  test("client errors redact credentials returned by the service", async () => {
    const { fetch } = mockFetch({ message: "bad Bearer abcdefghijklmnop" }, 400);
    const client = new WorklinkClient({ fetch, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.createFleet({ FleetName: "acme-fleet" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WorklinkApiError);
    const apiError = caught as WorklinkApiError;
    expect(JSON.stringify(apiError.body)).not.toContain("abcdefghijklmnop");
    expect(apiError.message).not.toContain("abcdefghijklmnop");
  });

  test("concurrent refreshes collapse into a single flight", async () => {
    let refreshes = 0;
    const credentials = new SingleFlightCredentials(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `Bearer token-${refreshes}`;
    });

    const tokens = await Promise.all([credentials.get(), credentials.get(), credentials.get()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(credentials.refreshCount).toBe(1);
  });

  test("a failed refresh rejects every waiter and leaves no sticky token", async () => {
    let attempts = 0;
    const credentials = new SingleFlightCredentials(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "Bearer recovered";
    });

    const results = await Promise.allSettled([credentials.get(), credentials.get()]);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(await credentials.get()).toBe("Bearer recovered");
    expect(attempts).toBe(2);
  });

  test("credential source headers are validated and attached once", async () => {
    const { fetch, calls } = mockFetch({});
    const credentials = new SingleFlightCredentials(async () => "Bearer good-token");
    const client = new WorklinkClient({ fetch, credentials });
    await client.createFleet({ FleetName: "acme-fleet" });
    const recorded = calls[0];
    expect(recorded?.headers.get("Authorization")).toBe("Bearer good-token");

    const hostile = new SingleFlightCredentials(async () => "Bearer a\r\nX-Injected: 1");
    const hostileClient = new WorklinkClient({ fetch: mockFetch().fetch, credentials: hostile });
    await expect(hostileClient.createFleet({ FleetName: "acme-fleet" })).rejects.toBeInstanceOf(
      UnsafeInputError
    );
  });
});
