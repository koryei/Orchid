import { describe, expect, test } from "bun:test";
import {
  FinSpaceDataApiError,
  FinSpaceDataClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { inspectPayload } from "../src/mcp";
import { MCP_TOOLS, findTool } from "../src/mcp";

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

const BASE = "https://finspace-api.us-east-1.amazonaws.com";

const POLLUTED = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and CRLF paths never leave the service origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("\\\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/datasetsv2\r\nHost: evil.example.com")).toThrow(
      /control characters/
    );
    const url = new URL(client.buildUrl("/user/@evil.example.com"));
    expect(url.origin).toBe(BASE);
  });

  test("a hostile path parameter cannot rewrite the host", async () => {
    const { fetch, calls } = mockFetch(() => json({ userId: "u1" }));
    const client = new FinSpaceDataClient({ fetch, maxRetries: 0 });
    const res = (await client.getUser({ userId: "@evil.example.com" })) as { userId?: string };
    expect(res.userId).toBe("u1");
    expect(new URL(calls[0]?.url ?? "").origin).toBe(BASE);
    expect(calls[0]?.url).toBe(`${BASE}/user/%40evil.example.com`);
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded traversal is refused before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceDataClient({ fetch, maxRetries: 0 });
    const attacks = [
      "../etc/passwd",
      "..%2Fetc%2Fpasswd",
      "%2e%2e%2fadmin",
      "%2E%2E/admin",
      "%252e%252e%252fadmin",
      "..\\windows\\system32",
      "a\r\nX-Injected: 1",
      ".",
    ];
    for (const attack of attacks) {
      await expect(client.getUser({ userId: attack })).rejects.toThrow(/Unsafe path parameter/);
    }
    await expect(client.getUser({ userId: "" })).rejects.toThrow(/Empty path parameter/);
    expect(calls).toHaveLength(0);
  });

  test("a benign identifier with dots inside a name still resolves", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasetId: "my.dataset.v2" }));
    const client = new FinSpaceDataClient({ fetch, maxRetries: 0 });
    await client.getDataset({ datasetId: "my.dataset.v2" });
    expect(calls[0]?.url).toBe(`${BASE}/datasetsv2/my.dataset.v2`);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in an argument bag is refused and the prototype stays clean", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceDataClient({ fetch, maxRetries: 0 });
    const args = { userId: "u1", ...POLLUTED };
    await expect(client.getUser(args)).rejects.toThrow(/Unsafe parameter name: __proto__/);
    expect(calls).toHaveLength(0);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("constructor.prototype nested inside a body is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceDataClient({ fetch, maxRetries: 0 });
    const nested = JSON.parse(
      '{"datasetId":"ds1","changeType":"REPLACE","sourceParams":{"constructor":{"prototype":{"admin":true}}},"formatParams":{"formatType":"CSV"}}'
    ) as JsonObject;
    await expect(client.createChangeset(nested)).rejects.toThrow(/Unsafe parameter name: constructor/);
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject polluting keys instead of merging them", () => {
    const tool = findTool("CreateChangeset");
    const polluted = JSON.parse(
      '{"datasetId":"ds1","changeType":"REPLACE","sourceParams":{"__proto__":{"admin":true}},"formatParams":{"formatType":"CSV"}}'
    ) as JsonObject;
    expect(tool?.inputSchema.safeParse(polluted).success).toBe(false);
    expect(({} as JsonObject).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("per-call header values and names with control characters are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceDataClient({ fetch, maxRetries: 0 });
    await expect(
      client.getUser({ userId: "u1" }, { headers: { "X-Trace": "ok\r\nX-Injected: 1" } })
    ).rejects.toThrow(/Unsafe header value/);
    await expect(
      client.getUser({ userId: "u1" }, { headers: { "Bad Name": "value" } })
    ).rejects.toThrow(/Unsafe header name/);
    expect(calls).toHaveLength(0);
  });

  test("default headers and tokens cannot smuggle a second header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const configured = new FinSpaceDataClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Api-Key": "key\r\nX-Injected: 1" },
    });
    await expect(configured.listDatasets()).rejects.toThrow(/Unsafe header value/);

    const token = "token\r\nX-Injected: 1";
    const tokenClient = new FinSpaceDataClient({
      fetch,
      maxRetries: 0,
      getToken: async () => token,
    });
    let message = "";
    try {
      await tokenClient.listDatasets();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toMatch(/Unsafe header value for Authorization/);
    expect(message.includes(token)).toBe(false);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized and deeply nested inputs are neutralised by bounded schemas", () => {
    const listUsers = findTool("ListUsers");
    const started = Date.now();
    expect(listUsers?.inputSchema.safeParse({ nextToken: "a".repeat(100_000) }).success).toBe(false);
    expect(listUsers?.inputSchema.safeParse({ nextToken: "a".repeat(100_000) + "!" }).success).toBe(
      false
    );
    expect(Date.now() - started).toBeLessThan(1000);

    let deep: unknown = "leaf";
    for (let i = 0; i < 20; i += 1) deep = { nested: deep };
    expect(inspectPayload(deep)).toBe("Payload is nested too deeply");
    expect(inspectPayload(new Array(3000).fill("x"))).toBe("Payload has too many nodes");
    expect(inspectPayload({ ok: ["fine", { deeper: "fine" }] })).toBeNull();
  });

  test("every tool schema rejects a payload that is too large for its fields", () => {
    const createDataset = findTool("CreateDataset");
    const huge = {
      datasetTitle: "t".repeat(10_000),
      kind: "TABULAR",
      permissionGroupParams: {},
    };
    expect(createDataset?.inputSchema.safeParse(huge).success).toBe(false);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success && tool.path.includes("{")).toBe(false);
    }
  });
});

describe("redteam: auth token handling", () => {
  test("concurrent calls share a single in-flight token refresh", async () => {
    const { fetch } = mockFetch(() => json({ userId: "u1" }));
    let refreshes = 0;
    const client = new FinSpaceDataClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getUser({ userId: "u1" }), client.getUser({ userId: "u2" })]);
    expect(refreshes).toBe(1);
  });

  test("error messages never contain the access token", async () => {
    const secret = "super-secret-token-value";
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const client = new FinSpaceDataClient({
      fetch,
      maxRetries: 0,
      getToken: async () => secret,
    });
    let caught: unknown;
    try {
      await client.getUser({ userId: "u1" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(FinSpaceDataApiError);
    const apiError = caught as FinSpaceDataApiError;
    expect(apiError.message.includes(secret)).toBe(false);
    expect(JSON.stringify(apiError.body).includes(secret)).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${secret}`);
  });
});
