import { describe, expect, test } from "bun:test";
import { CloudFrontApiError, CloudFrontClient } from "../src/client";
import { SingleFlight, assertSafeJson, MAX_PAYLOAD_DEPTH } from "../src/guards";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://cloudfront.amazonaws.com";

function mockFetch(responder: () => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: () => number;
} {
  let count = 0;
  const impl = async (): Promise<Response> => {
    count += 1;
    return responder();
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls: () => count };
}

describe("redteam: ReDoS and payload denial-of-service", () => {
  test("a pathologically long resource ARN is rejected quickly by the schema", () => {
    const tool = findTool("ListTagsForResource2018_06_18");
    expect(tool).toBeDefined();
    const hostile = `arn:aws:cloudfront::123456789012:${"a".repeat(200_000)}`;
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ Resource: hostile });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(
      tool?.inputSchema.safeParse({ Resource: "arn:aws:cloudfront::123456789012:distribution/E1" })
        .success
    ).toBe(true);
  });

  test("deeply nested and oversized bodies are refused", async () => {
    let nested = "";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 8; i += 1) {
      nested = `{"a":${nested || "1"}}`;
    }
    const deep = JSON.parse(nested) as unknown;
    expect(() => assertSafeJson(deep)).toThrow(/deeply nested/);

    const { fetch, calls } = mockFetch(() => new Response("<ok/>", { status: 200 }));
    const client = new CloudFrontClient({ fetch });
    await expect(client.createDistribution("x".repeat(2_000_000))).rejects.toThrow(/oversized/);
    expect(calls()).toBe(0);
  });

  test("the MCP body schema rejects hostile payloads without calling the network", async () => {
    const tool = findTool("CreateDistribution2018_06_18");
    expect(tool).toBeDefined();
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(tool?.inputSchema.safeParse({ body: protoBody }).success).toBe(false);

    const hugeKeys: Record<string, unknown> = {};
    for (let i = 0; i < 60_000; i += 1) {
      hugeKeys[`k${i}`] = i;
    }
    expect(tool?.inputSchema.safeParse({ body: hugeKeys }).success).toBe(false);

    let nested = "";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 8; i += 1) {
      nested = `{"a":${nested || "1"}}`;
    }
    expect(tool?.inputSchema.safeParse({ body: JSON.parse(nested) as unknown }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { DistributionConfig: {} } }).success).toBe(true);

    const { fetch, calls } = mockFetch(() => new Response("<ok/>", { status: 200 }));
    const client = new CloudFrontClient({ fetch });
    await expect(
      callTool("CreateDistribution2018_06_18", { body: protoBody }, client)
    ).rejects.toThrow(/Invalid MCP tool input/);
    expect(calls()).toBe(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("API errors never echo the Authorization credential", async () => {
    const token = "supersecret-token-value-123456";
    const { fetch } = mockFetch(
      () =>
        new Response(`<Error>bad token ${token}</Error>`, {
          status: 403,
          headers: { "Content-Type": "text/xml" },
        })
    );
    const client = new CloudFrontClient({
      fetch,
      headers: { Authorization: `AWS4-HMAC-SHA256 Credential=${token}` },
      maxRetries: 0,
    });

    let caught: unknown;
    try {
      await client.getDistribution("E1");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CloudFrontApiError);
    const apiError = caught as CloudFrontApiError;
    expect(apiError.message).not.toContain(token);
    expect(apiError.body).not.toContain(token);
    expect(apiError.body).toContain("[REDACTED]");
  });

  test("concurrent requests share one in-flight token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => new Response("<ok/>", { status: 200 }));
    const client = new CloudFrontClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });

    await Promise.all([
      client.getDistribution("E1"),
      client.getDistribution("E2"),
      client.getDistribution("E3"),
      client.getDistribution("E4"),
    ]);

    expect(refreshes).toBe(1);
  });

  test("SingleFlight never runs two refreshes at once", async () => {
    const flight = new SingleFlight();
    let running = 0;
    let maxRunning = 0;
    const task = async (): Promise<string> => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((resolve) => setTimeout(resolve, 2));
      running -= 1;
      return "tok";
    };

    const results = await Promise.all([flight.run(task), flight.run(task), flight.run(task)]);

    expect(results).toEqual(["tok", "tok", "tok"]);
    expect(maxRunning).toBe(1);
  });

  test("a token containing CRLF is refused instead of being sent", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<ok/>", { status: 200 }));
    const client = new CloudFrontClient({
      fetch,
      tokenProvider: () => "abc\r\nX-Injected: 1",
    });

    await expect(client.getDistribution("E1")).rejects.toThrow(/Invalid header value/);
    expect(calls()).toBe(0);
  });

  test("the service origin is preserved for every dispatched call", async () => {
    const urls: string[] = [];
    const spy = new CloudFrontClient({
      fetch: (async (input: string | URL | Request) => {
        urls.push(typeof input === "string" ? input : String(input));
        return new Response("<ok/>", { status: 200 });
      }) as unknown as typeof globalThis.fetch,
    });

    await spy.getDistribution("E1");

    expect(new URL(urls[0] ?? "").origin).toBe(BASE);
  });
});
