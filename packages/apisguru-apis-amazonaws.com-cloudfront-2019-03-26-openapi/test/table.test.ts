import { describe, expect, test } from "bun:test";
import { CloudFrontClient, SDK_ENDPOINTS, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response;

function mockFetch(responder: Responder = () => json({ ok: true })): {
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** `GetDistribution2019_03_26` becomes `getDistribution`. */
function sdkName(operationId: string): string {
  const base = operationId.replace(/2019_03_26$/, "");
  return base.charAt(0).toLowerCase() + base.slice(1);
}

const BASE = "https://cloudfront.amazonaws.com";
const ARN = "arn:aws:cloudfront::123456789012:distribution/ABCD";

describe("endpoint table drives the client", () => {
  test("every row has a callable client method", () => {
    const client = new CloudFrontClient({ fetch: mockFetch().fetch });
    const names = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      const name = sdkName(endpoint.operationId);
      names.add(name);
      const method = (client as unknown as Record<string, unknown>)[name];
      expect(typeof method).toBe("function");
    }
    expect(names.size).toBe(SDK_ENDPOINTS.length);
  });

  test("list operations append Marker and MaxItems only when supplied", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });

    await client.listPublicKeys();
    await client.listPublicKeys({ Marker: "m-2", MaxItems: "7" });

    expect(calls[0]?.url).toBe(`${BASE}/2019-03-26/public-key`);
    expect(calls[1]?.url).toBe(`${BASE}/2019-03-26/public-key?Marker=m-2&MaxItems=7`);
  });

  test("fragment flags are pinned and fragment parameters stay in the query", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });

    await client.listTagsForResource({ Resource: ARN });
    await client.tagResource({ Resource: ARN }, { Tags: { Items: [] } });

    expect(calls[0]?.url).toBe(
      `${BASE}/2019-03-26/tagging?Resource=${encodeURIComponent(ARN)}#Resource`
    );
    expect(calls[1]?.url).toBe(
      `${BASE}/2019-03-26/tagging?Resource=${encodeURIComponent(ARN)}&Operation=Tag#Operation=Tag&Resource`
    );
    expect(calls[1]?.method).toBe("POST");
  });

  test("If-Match is sent for PUT and DELETE but ignored elsewhere", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });

    await client.updateDistribution({ Id: "D1", "If-Match": "etag-1" }, { Comment: "c" });
    await client.getDistribution({ Id: "D1", "If-Match": "etag-2" });

    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("unknown operation ids are refused", async () => {
    const client = new CloudFrontClient({ fetch: mockFetch().fetch });
    expect(() => client.call("Nope2019_03_26")).toThrow(/Unknown operation/);
  });

  test("an empty JSON body is still serialized for write operations", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });

    await client.createPublicKey({});

    expect(calls[0]?.body).toBe("{}");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });
});

/** Documented path parameters of one tool, filled with valid sample values. */
function samplePathParams(toolPath: string): JsonObject {
  const input: JsonObject = {};
  for (const match of toolPath.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1] ?? "";
    input[name] = name === "Resource" ? ARN : "A1";
  }
  return input;
}

describe("endpoint table drives the MCP server", () => {
  test("every tool accepts its documented parameters", () => {
    for (const tool of MCP_TOOLS) {
      const input = samplePathParams(tool.path);
      if (tool.method === "POST" || tool.method === "PUT") {
        input.body = { Comment: "ok" };
      }
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
    }
  });

  test("every tool rejects a missing required path parameter", () => {
    for (const tool of MCP_TOOLS) {
      const input = samplePathParams(tool.path);
      for (const name of Object.keys(input)) {
        const missing: JsonObject = { ...input };
        delete missing[name];
        expect(tool.inputSchema.safeParse(missing).success).toBe(false);
      }
    }
  });

  test("every write tool rejects a hostile body", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    for (const tool of MCP_TOOLS) {
      if (tool.method !== "POST" && tool.method !== "PUT") continue;
      const input = { ...samplePathParams(tool.path), body: hostile };
      expect(tool.inputSchema.safeParse(input).success).toBe(false);
    }
  });

  test("a handler failure is redacted and prefixed with the tool name", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error("upstream said Bearer leaky-value");
    });
    const client = new CloudFrontClient({ fetch, maxRetries: 0 });

    let message = "";
    try {
      await callTool("GetPublicKey2019_03_26", { Id: "K1" }, client);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain("GetPublicKey2019_03_26 failed");
    expect(message).not.toContain("leaky-value");
  });

  test("optional If-Match is accepted by update tools", () => {
    const tool = findTool("UpdatePublicKey2019_03_26");
    expect(tool?.inputSchema.safeParse({ Id: "K1", body: {} }).success).toBe(true);
    expect(
      tool?.inputSchema.safeParse({ Id: "K1", "If-Match": "E2QWRUHAPOMQZL", body: {} }).success
    ).toBe(true);
    expect(tool?.inputSchema.safeParse({ Id: "K1", "If-Match": "x\r\nY: 1", body: {} }).success).toBe(
      false
    );
  });

  test("path parameter schemas refuse traversal segments", () => {
    const tool = findTool("GetDistribution2019_03_26");
    for (const attack of ["..", ".", "../etc", "a/b", "a\\b"]) {
      expect(tool?.inputSchema.safeParse({ Id: attack }).success).toBe(false);
    }
  });
});
