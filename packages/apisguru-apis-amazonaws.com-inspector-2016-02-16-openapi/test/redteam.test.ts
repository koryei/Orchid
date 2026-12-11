import { describe, expect, test } from "bun:test";
import { InspectorApiError, InspectorClient, createClient, type JsonObject } from "../src/client";
import {
  UnsafeInputError,
  assertSafeHeader,
  assertSafeJson,
  isSafeJson,
  jsonSafety,
} from "../src/guard";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { depthOf, exceedsDepth, guardToolInput, safeText } from "../src/mcp-safety";
import { redactSecrets, redactUnknown, scrubError } from "../src/redact";
import { SingleFlightTokenSource, type TokenSet } from "../src/auth";
import { appendQuery, encodeSegment } from "../src/url";

const TARGET_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc";
const RUN_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc/template/0-def/run/0-ghi";
const SECRET = "Bearer sk-live-abcdef0123456789";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: () => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Builds a payload without a type assertion, the way an attacker would send it. */
function hostile(raw: string): JsonObject {
  return JSON.parse(raw) as JsonObject;
}

async function messageOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected the call to fail");
}

describe("redteam: SSRF and origin override", () => {
  test("refuses to resolve an endpoint path onto a foreign origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/collect")).toThrow(UnsafeInputError);
    expect(() => client.buildUrl("/\\evil.example.com/collect")).toThrow(UnsafeInputError);
    expect(() => client.buildUrl("/#X-Amz-Target=a\\..\\..\\evil")).toThrow(UnsafeInputError);
    expect(new URL(client.buildUrl("/#X-Amz-Target=InspectorService.ListFindings")).origin).toBe(
      "https://inspector.us-east-1.amazonaws.com"
    );
  });

  test("refuses base URLs with credentials, non-http protocols or remote cleartext", () => {
    expect(() => new InspectorClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      UnsafeInputError
    );
    expect(() => new InspectorClient({ baseUrl: "file:///etc/passwd" })).toThrow(UnsafeInputError);
    expect(() => new InspectorClient({ baseUrl: "http://evil.example.com" })).toThrow(
      UnsafeInputError
    );
    expect(
      () => new InspectorClient({ baseUrl: "https://inspector.amazonaws.com/?next=evil" })
    ).toThrow(UnsafeInputError);
    expect(new InspectorClient({ baseUrl: "http://127.0.0.1:8080" }).buildUrl("/")).toBe(
      "http://127.0.0.1:8080/"
    );
  });

  test("refuses a region that injects a host or path", () => {
    expect(() => new InspectorClient({ region: "us-east-1.evil.com" })).toThrow(UnsafeInputError);
    expect(() => new InspectorClient({ region: "../../etc" })).toThrow(UnsafeInputError);
    expect(() => new InspectorClient({ region: "us-east-1@evil.com" })).toThrow(UnsafeInputError);
    expect(new InspectorClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://inspector.eu-west-1.amazonaws.com/"
    );
  });
});

describe("redteam: path traversal and encoding", () => {
  test("rejects traversal, encoded separators and CRLF in path segments", () => {
    expect(() => encodeSegment("../../etc/passwd")).toThrow(UnsafeInputError);
    expect(() => encodeSegment("%2e%2e/%2e%2e")).toThrow(UnsafeInputError);
    expect(() => encodeSegment("a%2Fb")).toThrow(UnsafeInputError);
    expect(() => encodeSegment("a\\b")).toThrow(UnsafeInputError);
    expect(() => encodeSegment("a\r\nSet-Cookie: x")).toThrow(UnsafeInputError);
    expect(encodeSegment("target-abc_1.2")).toBe("target-abc_1.2");
    expect(encodeSegment("a/b")).toBe("a%2Fb");
  });

  test("refuses prototype-polluting query keys and control characters", () => {
    const protoQuery = hostile('{"__proto__": "x"}');
    expect(() => appendQuery("/p", protoQuery as never)).toThrow(UnsafeInputError);
    expect(() => appendQuery("/p", { nextToken: "a\r\nHost: evil" })).toThrow(UnsafeInputError);
    expect(appendQuery("/p#f", { nextToken: "abc" })).toBe("/p?nextToken=abc#f");
  });

  test("a paginated SDK call cannot smuggle CRLF into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InspectorClient({ fetch, maxRetries: 0 });
    await expect(client.listFindings({ nextToken: "t1\r\nX-Injected: 1" })).rejects.toBeInstanceOf(
      UnsafeInputError
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses payloads carrying __proto__, constructor or prototype keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InspectorClient({ fetch, maxRetries: 0 });
    const polluted = hostile('{"assessmentTemplateArn": "arn:x", "__proto__": {"isAdmin": true}}');
    await expect(client.startAssessmentRun(polluted as never)).rejects.toBeInstanceOf(
      UnsafeInputError
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("the shared guard reports the first violation without echoing values", () => {
    const nested = hostile('{"a": {"constructor": {"prototype": {"polluted": 1}}}}');
    expect(isSafeJson({ a: [1, 2, 3] })).toBe(true);
    expect(jsonSafety(nested)).toBe("the payload contains a forbidden key");
    expect(() => assertSafeJson(nested)).toThrow(UnsafeInputError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects header values and names carrying CRLF or separators", () => {
    expect(() => assertSafeHeader("X-Trace", "ok\r\nX-Evil: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Trace", "ok\nX-Evil: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Trace", "ok\u0000evil")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X Trace", "ok")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Trace: evil", "ok")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Trace", "ok")).not.toThrow();
  });

  test("per-request headers are validated before any network traffic", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InspectorClient({ fetch, maxRetries: 0 });
    await expect(
      client.describeCrossAccountAccessRole({ headers: { "X-Trace": "a\r\nX-Evil: 1" } })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("constructor headers are validated too", () => {
    expect(() => new InspectorClient({ headers: { "X-Trace": "a\r\nX-Evil: 1" } })).toThrow(
      UnsafeInputError
    );
  });
});

describe("redteam: schema denial of service", () => {
  test("rejects deeply nested payloads without exhausting the stack", () => {
    let deep = "{}";
    for (let i = 0; i < 500; i += 1) {
      deep = `{"a": ${deep}}`;
    }
    const parsed = hostile(deep);
    expect(exceedsDepth(parsed)).toBe(true);
    expect(depthOf(parsed)).toBeGreaterThan(32);
    expect(() => guardToolInput(parsed)).toThrow(UnsafeInputError);
    expect(() => assertSafeJson(parsed)).toThrow(UnsafeInputError);
  });

  test("MCP tool schemas refuse oversized strings and huge arrays", () => {
    const huge = "a".repeat(1_000_000);
    const tool = findTool("DeleteAssessmentRun");
    expect(tool?.inputSchema.safeParse({ assessmentRunArn: huge }).success).toBe(false);
    const preview = findTool("PreviewAgents");
    expect(
      preview?.inputSchema.safeParse({ previewAgentsArn: TARGET_ARN, nextToken: huge }).success
    ).toBe(false);
    const many = Array.from({ length: 500 }, (_v, i) => `${TARGET_ARN}/${i}`);
    expect(findTool("DescribeFindings")?.inputSchema.safeParse({ findingArns: many }).success).toBe(
      false
    );
    expect(
      findTool("DescribeFindings")?.inputSchema.safeParse({ findingArns: [TARGET_ARN] }).success
    ).toBe(true);
  });

  test("safeText bounds length and refuses control characters", () => {
    const schema = safeText(8, "bounded text");
    expect(schema.safeParse("abc").success).toBe(true);
    expect(schema.safeParse("").success).toBe(false);
    expect(schema.safeParse("abcdefghi").success).toBe(false);
    expect(schema.safeParse("abc\u0007def").success).toBe(false);
  });

  test("every MCP tool schema stays linear on a hostile input", () => {
    const hostileInput = hostile('{"__proto__": {"x": 1}, "assessmentRunArn": "arn:x"}');
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(hostileInput).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error payloads and messages are redacted", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: `invalid token ${SECRET}`, Authorization: SECRET }, 400)
    );
    const client = new InspectorClient({ fetch, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.describeCrossAccountAccessRole();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(InspectorApiError);
    const apiError = caught as InspectorApiError;
    const serialised = JSON.stringify(apiError.body);
    expect(serialised).not.toContain("sk-live-abcdef0123456789");
    expect(serialised).toContain("[REDACTED]");
    expect(apiError.message).not.toContain("sk-live");
  });

  test("a failing fetch cannot leak a token through its message", async () => {
    const leakingFetch = (): Promise<Response> =>
      Promise.reject(new Error(`connect ECONNREFUSED while sending ${SECRET}`));
    const client = new InspectorClient({
      fetch: leakingFetch as unknown as typeof globalThis.fetch,
      maxRetries: 0,
    });
    const message = await messageOf(client.describeCrossAccountAccessRole());
    expect(message).not.toContain("sk-live-abcdef0123456789");
    expect(message).toContain("[REDACTED]");
  });

  test("redactSecrets and redactUnknown strip bearer tokens and signed query values", () => {
    expect(redactSecrets(`auth ${SECRET} failed`)).not.toContain("sk-live");
    expect(redactSecrets("https://x/y?X-Amz-Signature=deadbeef&a=1")).not.toContain("deadbeef");
    expect(redactSecrets("access_token=abc123&state=1")).not.toContain("abc123");
    const redacted = redactUnknown({ nested: [SECRET], keep: 1 }) as JsonObject;
    expect(JSON.stringify(redacted)).not.toContain("sk-live");
    expect(redacted.keep).toBe(1);
  });

  test("concurrent 401s share exactly one refresh instead of racing it", async () => {
    let refreshes = 0;
    const refresher = async (): Promise<TokenSet> => {
      refreshes += 1;
      const n = refreshes;
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
      return { accessToken: `token-${n}`, expiresAt: Date.now() + 60_000 };
    };
    const source = new SingleFlightTokenSource(refresher);
    const tokens = await Promise.all([
      source.getToken(),
      source.getToken(),
      source.getToken(),
      source.getToken(),
    ]);
    expect(new Set(tokens).size).toBe(1);
    expect(refreshes).toBe(1);
    expect(JSON.stringify(tokens)).not.toContain("sk-live");
  });

  test("MCP handlers scrub secrets out of a failing client", async () => {
    const leakingFetch = (): Promise<Response> =>
      Promise.reject(new Error(`upstream said ${SECRET}`));
    const client = new InspectorClient({
      fetch: leakingFetch as unknown as typeof globalThis.fetch,
      maxRetries: 0,
    });
    let caught: unknown;
    try {
      await callTool("DeleteAssessmentRun", { assessmentRunArn: RUN_ARN }, client);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    const error = caught as Error;
    expect(error.message).not.toContain("sk-live-abcdef0123456789");
    expect(scrubError(error).message).toContain("[REDACTED]");
  });
});
