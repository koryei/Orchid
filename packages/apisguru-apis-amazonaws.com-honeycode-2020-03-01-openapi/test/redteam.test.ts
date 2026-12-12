import { describe, expect, test } from "bun:test";
import {
  HoneycodeApiError,
  HoneycodeClient,
  fillPath,
  resolveSameOrigin,
  safeStringify,
  type JsonObject,
} from "../src/client";
import { assertNoPrototypePollution, redactSecrets } from "../src/security";
import { callTool, findTool } from "../src/mcp";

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
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function jsonResponse(body: JsonObject, status = 200): Response {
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

const BASE = "https://honeycode.us-east-1.amazonaws.com";
const WORKBOOK = "11111111-2222-3333-4444-555555555555";
const TABLE = "66666666-7777-8888-9999-aaaaaaaaaaaa";
const SCREEN = "12345678-1234-1234-1234-123456789012";
const ARN = "arn:aws:honeycode:us-east-1:123456789012:workbook:abc";
const SECRET = "SuperSecretTokenValue1234567890";

/** Builds hostile values without `any`, through JSON.parse. */
function hostile(json: string): JsonObject {
  return JSON.parse(json) as JsonObject;
}

describe("redteam: origin override and SSRF", () => {
  test("path parameters cannot override the request origin", () => {
    const client = new HoneycodeClient({ fetch: mockFetch(() => jsonResponse({})).fetch });
    for (const evil of [
      "//evil.example.com/x",
      "https://evil.example.com/x",
      "http://169.254.169.254/latest/meta-data",
      "file:///etc/passwd",
      "\\\\evil.example.com\\x",
    ]) {
      expect(() => fillPath("/workbooks/{workbookId}/tables", { workbookId: evil })).toThrow();
      expect(() =>
        client.buildUrl(fillPath("/workbooks/{workbookId}/tables", { workbookId: evil }))
      ).toThrow();
    }
    expect(fillPath("/workbooks/{workbookId}", { workbookId: WORKBOOK })).toBe(
      `/workbooks/${WORKBOOK}`
    );
  });

  test("base URLs carrying credentials or foreign paths are refused", () => {
    expect(() => resolveSameOrigin("https://user:pass@honeycode.amazonaws.com", "/x")).toThrow(
      /credentials/
    );
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/screendata")).toBe(`${BASE}/screendata`);
  });

  test("the import URL schema rejects loopback and metadata hosts", () => {
    const tool = findTool("StartTableDataImportJob");
    expect(tool).toBeDefined();
    const base = {
      workbookId: WORKBOOK,
      tableId: TABLE,
      dataFormat: "DELIMITED_TEXT",
      importOptions: { delimitedTextOptions: { delimiter: "," } },
      clientRequestToken: "c".repeat(32),
    };
    for (const url of [
      "https://localhost/data.csv",
      "https://169.254.169.254/latest/meta-data",
      "https://127.0.0.1/data.csv",
      "https://user:pass@example.com/data.csv",
      "http://example.com/data.csv",
    ]) {
      const parsed = tool?.inputSchema.safeParse({
        ...base,
        dataSource: { dataSourceConfig: { dataSourceUrl: url } },
      });
      expect(parsed?.success).toBe(false);
    }
    const ok = tool?.inputSchema.safeParse({
      ...base,
      dataSource: { dataSourceConfig: { dataSourceUrl: "https://example.com/data.csv" } },
    });
    expect(ok?.success).toBe(true);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments and encoded separators are refused in path parameters", () => {
    for (const evil of [
      "../../admin",
      "..",
      ".",
      "%2e%2e/admin",
      "a%2f..%2fb",
      "a%5c..%5cb",
      "x/../y",
    ]) {
      expect(() => fillPath("/workbooks/{workbookId}", { workbookId: evil })).toThrow(
        /traversal/
      );
    }
  });

  test("a traversal attempt never reaches the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tables: [] }));
    const client = new HoneycodeClient({ fetch });

    await expect(client.listTables({ workbookId: "../../tags/other" })).rejects.toThrow(
      /traversal/
    );
    expect(calls).toHaveLength(0);
  });

  test("the ARN schema rejects traversal and control characters", () => {
    const tool = findTool("ListTagsForResource");
    expect(tool?.inputSchema.safeParse({ resourceArn: `${ARN}/../../x` }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceArn: "arn:aws:honeycode:us-east-1:1:x:y\r\nX: 1" })
        .success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceArn: ARN }).success).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in a request body are refused before serialization", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });
    const polluted = hostile('{"tags":{"__proto__":{"polluted":true}}}');

    await expect(
      client.tagResource({ resourceArn: ARN, tags: polluted.tags as Record<string, string> })
    ).rejects.toThrow(/prototype-polluting/);
    expect(calls).toHaveLength(0);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are refused too", () => {
    const payload = hostile('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertNoPrototypePollution(payload)).toThrow(/prototype-polluting/);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("the MCP layer rejects prototype-polluting input without invoking the handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });
    const polluted = hostile(
      `{"workbookId":"${WORKBOOK}","tableId":"${TABLE}","rowsToCreate":[{"batchItemId":"a","cellsToCreate":{"c":{"__proto__":{"fact":"x"}}}}]}`
    );

    await expect(callTool("BatchCreateTableRows", polluted, client)).rejects.toThrow(
      /prototype-polluting/
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in custom headers is refused", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });

    await expect(
      client.listTables({ workbookId: WORKBOOK }, { headers: { "X-Test": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });

  test("CRLF in an auth header and a Host override are refused", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });

    await expect(
      client.listTables(
        { workbookId: WORKBOOK },
        { headers: { Authorization: `Bearer ${SECRET}\r\nX-Evil: 1` } }
      )
    ).rejects.toThrow(/CRLF/);

    await expect(
      client.listTables({ workbookId: WORKBOOK }, { headers: { Host: "evil.example.com" } })
    ).rejects.toThrow(/override the Host/);
    expect(calls).toHaveLength(0);
  });

  test("invalid header names are refused", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });

    await expect(
      client.listTables({ workbookId: WORKBOOK }, { headers: { "Bad Header": "v" } })
    ).rejects.toThrow(/Invalid header name/);
    expect(calls).toHaveLength(0);
  });

  test("control characters in path parameters are percent-encoded, not injected", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tables: [] }));
    const client = new HoneycodeClient({ fetch });

    await client.listTables({ workbookId: "a\u0000b\r\nX-Evil: 1" });
    const call = callAt(calls, 0);
    expect(call.url).not.toContain("\r");
    expect(call.url).not.toContain("\n");
    expect(call.url).not.toContain("\u0000");
    expect(new URL(call.url).origin).toBe(BASE);
    expect(call.headers.get("X-Evil")).toBeNull();
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("oversized and deeply nested payloads are refused", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch, maxPayloadChars: 512 });

    await expect(
      client.tagResource({
        resourceArn: ARN,
        tags: { big: "x".repeat(2048) as unknown as string },
      })
    ).rejects.toThrow(/Payload exceeds/);
    expect(calls).toHaveLength(0);

    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    await expect(
      client.tagResource({ resourceArn: ARN, tags: nested as unknown as Record<string, string> })
    ).rejects.toThrow(/nested too deeply/);
    expect(calls).toHaveLength(0);
  });

  test("a long adversarial string is handled in linear time", () => {
    const evil = `${"a".repeat(200_000)}${"!".repeat(5_000)}`;
    const started = Date.now();
    const redacted = redactSecrets(evil);
    expect(redacted.length).toBeGreaterThan(0);
    expect(Date.now() - started).toBeLessThan(500);
    expect(redactSecrets("token=abc123").includes("abc123")).toBe(false);
  });

  test("the MCP layer refuses deep nesting before schema validation", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });
    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    await expect(
      callTool("ListTables", { workbookId: WORKBOOK, extra: nested }, client)
    ).rejects.toThrow(/nested too deeply/);
    expect(calls).toHaveLength(0);
  });

  test("safeStringify survives cycles and BigInt", () => {
    const cyclic: JsonObject = { a: 1 };
    cyclic.self = cyclic;
    cyclic.big = BigInt(10);
    const serialized = safeStringify(cyclic);
    expect(serialized).toContain("[Circular]");
    expect(serialized).toContain("10");
  });
});

describe("redteam: token leakage", () => {
  test("error messages and bodies never carry the credential", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({ message: `denied for token=${SECRET}`, authorization: `Bearer ${SECRET}` }, 480)
    );
    const client = new HoneycodeClient({ fetch });

    let caught: unknown;
    try {
      await client.listTables({ workbookId: WORKBOOK });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HoneycodeApiError);
    const apiError = caught as HoneycodeApiError;
    expect(apiError.message.includes(SECRET)).toBe(false);
    expect(JSON.stringify(apiError.body).includes(SECRET)).toBe(false);
    expect(apiError.status).toBe(480);
  });

  test("validation errors from the MCP layer are redacted", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });
    const message = `token=${SECRET}`;
    const redacted = redactSecrets(message);
    expect(redacted.includes(SECRET)).toBe(false);
    expect(redacted).toContain("[redacted]");

    await expect(
      callTool("ListTables", { workbookId: `${message}\r\nX: 1` }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("concurrent aborted requests do not leak state between callers", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 1);
        })
    );
    const client = new HoneycodeClient({ fetch, maxRetries: 0, timeoutMs: 5 });

    const results = await Promise.allSettled([
      client.listTables({ workbookId: WORKBOOK }),
      client.listTables({ workbookId: TABLE }),
      client.listTables({ workbookId: SCREEN }),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(calls).toHaveLength(3);
    const urls = calls.map((call) => new URL(call.url).pathname);
    expect(new Set(urls).size).toBe(3);
  });
});
