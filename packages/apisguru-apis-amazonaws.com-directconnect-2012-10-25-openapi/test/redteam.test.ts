import { describe, expect, test } from "bun:test";
import {
  DirectConnectApiError,
  DirectConnectClient,
  createClient,
  type DescribeConnectionsRequest,
  type JsonObject,
} from "../src/client";
import { MAX_MCP_STRING_LENGTH, assertBoundedInput, sanitizePayload } from "../src/guard";
import { callTool, findTool } from "../src/mcp";
import { callAt, json, mockFetch } from "./mock";

const BASE = "https://directconnect.us-east-1.amazonaws.com";
const TENANT_SECRET = "sk-live-9f8e7d6c5b4a";

/** Builds an object nested `depth` levels deep without recursion. */
function deeplyNested(depth: number, leaf: JsonObject): JsonObject {
  let out: JsonObject = leaf;
  for (let i = 0; i < depth; i += 1) {
    out = { nested: out };
  }
  return out;
}

describe("red-team: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and userinfo paths", () => {
    const client = createClient();

    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/@evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\r\nHost: evil.example.com")).toThrow(/control characters/);
  });

  test("an absolute URL smuggled into the path stays on the service origin", () => {
    const client = createClient();

    const resolved = new URL(client.buildUrl("https://evil.example.com/steal"));

    expect(resolved.origin).toBe(BASE);
    expect(resolved.host).toBe("directconnect.us-east-1.amazonaws.com");
  });
});

describe("red-team: path traversal", () => {
  test("refuses raw, encoded and double-encoded traversal segments", () => {
    const client = createClient();

    for (const hostile of [
      "/../admin",
      "/x/../y",
      "/%2e%2e/admin",
      "/%2E%2E/admin",
      "/a/%2f/b",
      "/a/%5c/b",
      "/..\\admin",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(/traversal|foreign origin/);
    }
    expect(client.buildUrl("/#X-Amz-Target=OvertureService.DescribeLags")).toBe(
      `${BASE}/#X-Amz-Target=OvertureService.DescribeLags`
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("sanitizePayload drops __proto__, constructor and prototype at every level", () => {
    const hostile = JSON.parse(
      '{"connectionId":"dxcon-1","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as Record<string, unknown>;

    const clean = sanitizePayload(hostile);

    expect(Object.keys(clean)).toEqual(["connectionId", "nested"]);
    expect(Object.keys(clean["nested"] as Record<string, unknown>)).toEqual([]);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("a polluting body never reaches the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({ connections: [] }));
    const client = new DirectConnectClient({ fetch });
    const hostile = JSON.parse(
      '{"connectionId":"dxcon-1","__proto__":{"polluted":true}}'
    ) as unknown as DescribeConnectionsRequest;

    await client.describeConnections(hostile);

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["connectionId"]);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("refuses CRLF, NUL, malformed names and destination-retargeting headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new DirectConnectClient({ fetch });

    await expect(client.describeLocations({ headers: { "X-Trace": "a\r\nX-Evil: 1" } })).rejects.toThrow(
      /CRLF/
    );
    await expect(client.describeLocations({ headers: { "X-Trace": "a\0b" } })).rejects.toThrow(/CRLF/);
    await expect(client.describeLocations({ headers: { Host: "evil.example.com" } })).rejects.toThrow(
      /reserved header/
    );
    await expect(
      client.describeLocations({ headers: { "X-Forwarded-Host": "evil.example.com" } })
    ).rejects.toThrow(/reserved header/);
    await expect(client.describeLocations({ headers: { "Bad Name": "v" } })).rejects.toThrow(
      /invalid name/
    );
    expect(calls).toHaveLength(0);
  });

  test("a well-formed custom header is still forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new DirectConnectClient({ fetch });

    await client.describeLocations({ headers: { "X-Trace-Id": "abc-123" } });

    expect(callAt(calls, 0).headers.get("X-Trace-Id")).toBe("abc-123");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("bounds deeply nested, oversized and huge-string MCP input", () => {
    expect(() => assertBoundedInput(deeplyNested(64, { a: 1 }))).toThrow(/nested deeper/);
    expect(() => assertBoundedInput(Array.from({ length: 25_000 }, () => 1))).toThrow(/too large/);
    expect(() => assertBoundedInput({ s: "x".repeat(MAX_MCP_STRING_LENGTH + 1) })).toThrow(
      /oversized string/
    );
    expect(() => assertBoundedInput({ s: "x".repeat(1_000) })).not.toThrow();
  });

  test("callTool rejects hostile nesting before the Zod schema runs", async () => {
    const base: JsonObject = { location: "EqSE2", bandwidth: "1Gbps", connectionName: "primary" };

    await expect(callTool("CreateConnection", deeplyNested(40, base))).rejects.toThrow(
      /nested deeper/
    );
    await expect(
      callTool("DeleteConnection", { connectionId: "x".repeat(MAX_MCP_STRING_LENGTH + 1) })
    ).rejects.toThrow(/oversized string/);
    await expect(
      callTool("DeleteConnection", JSON.parse('{"__proto__":{"connectionId":"dxcon-1"}}'))
    ).rejects.toThrow();
    expect(
      findTool("CreateConnection")?.inputSchema.safeParse(base).success
    ).toBe(true);
  });

  test("the tag-key regex stays linear on an adversarial near-match", () => {
    const tool = findTool("UntagResource");
    const adversarial = "a".repeat(20_000) + "!";

    const started = Date.now();
    const result = tool?.inputSchema.safeParse({
      resourceArn: "arn:aws:directconnect:us-east-1:123456789012:dxcon/dxcon-1",
      tagKeys: [adversarial],
    });

    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("red-team: credential leakage and refresh races", () => {
  test("the credential is redacted from the error body and message", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "DirectConnectClientException", message: `bad credential ${TENANT_SECRET}` }, 400)
    );
    const client = new DirectConnectClient({
      fetch,
      tokenProvider: async () => `Bearer ${TENANT_SECRET}`,
    });

    let caught: unknown;
    try {
      await client.describeLocations();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DirectConnectApiError);
    const apiError = caught as DirectConnectApiError;
    expect(apiError.message).not.toContain(TENANT_SECRET);
    expect(JSON.stringify(apiError.body)).not.toContain(TENANT_SECRET);
    expect(JSON.stringify(apiError.body)).toContain("[REDACTED]");
  });

  test("a concurrent 401 storm keeps one refresh and never leaks the token", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `Bearer ${TENANT_SECRET}`;
    };
    const { fetch } = mockFetch(() => json({ message: `expired ${TENANT_SECRET}` }, 401));
    const client = new DirectConnectClient({ fetch, tokenProvider: provider, maxRetries: 0 });

    const results = await Promise.allSettled([
      client.describeLocations(),
      client.describeLocations(),
      client.describeLocations(),
    ]);

    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
    for (const result of results) {
      if (result.status === "rejected") {
        const reason = result.reason as Error;
        expect(reason.message).not.toContain(TENANT_SECRET);
      }
    }
  });
});
