/**
 * Hostile red-team exploit regression suite.
 *
 * Covers SSRF/origin override, path traversal, prototype pollution,
 * CRLF/header injection, ReDoS and oversized/deep-nesting denial of service in
 * the Zod MCP schemas, auth-token leakage in error messages, and the
 * concurrent token-refresh race.
 */
import { describe, expect, test } from "bun:test";
import {
  MigrationHubOrchestratorApiError,
  MigrationHubOrchestratorClient,
  SingleFlightTokenProvider,
  assertBoundedPayload,
  assertSafeHeader,
  assertSafeOrigin,
  createClient,
  isDangerousKey,
  parseJsonSafely,
  redactMessage,
  resolveSameOrigin,
  sanitizeJsonValue,
  type CreateWorkflowRequest,
  type JsonObject,
} from "../src/index";
import { callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

/** Builds a deeply nested object of the requested depth. */
function nest(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const next: Record<string, unknown> = {};
    cursor.child = next;
    cursor = next;
  }
  return root;
}

const BASE = "https://migrationhub-orchestrator.us-east-1.amazonaws.com";
const WORKFLOW = "wf-1234abcd";
const ARN = "arn:aws:migrationhub-orchestrator:us-east-1:123456789012:workflow/wf-1234abcd";

describe("red-team: SSRF and origin override", () => {
  test("rejects protocol-relative, backslash and absolute foreign origins", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("\\\\evil.example.com")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("https://evil.example.com/x")).not.toThrow();
    expect(new URL(client.buildUrl("https://evil.example.com/x")).origin).toBe(BASE);
  });

  test("rejects a base URL that smuggles credentials or a foreign scheme", () => {
    expect(() => assertSafeOrigin("https://user:pass@evil.example.com")).toThrow(/credentials/);
    expect(() => assertSafeOrigin("javascript:alert(1)")).toThrow(/Unsupported base URL protocol/);
    expect(() => assertSafeOrigin("file:///etc/passwd")).toThrow(/Unsupported base URL protocol/);
    expect(() => assertSafeOrigin("not a url")).toThrow(/Invalid base URL/);
    expect(() => assertSafeOrigin(`${BASE}?next=https://evil.example.com`)).toThrow(
      /query or fragment/
    );
    expect(
      () => new MigrationHubOrchestratorClient({ baseUrl: "https://a:b@evil.example.com" })
    ).toThrow(/credentials/);
  });

  test("rejects dot-segment paths that would climb out of the base path", () => {
    expect(() => resolveSameOrigin(BASE, "/migrationworkflow/../../admin")).toThrow(/dot-segment/);
    expect(() => resolveSameOrigin(BASE, "/%2e%2e/%2e%2e/admin")).toThrow(/dot-segment/);
    expect(() => resolveSameOrigin(BASE, "/migrationworkflows/./")).toThrow(/dot-segment/);
    expect(() => resolveSameOrigin(BASE, "/migrationworkflows")).not.toThrow();
  });

  test("rejects control characters embedded in a request path", () => {
    expect(() => resolveSameOrigin(BASE, "/migrationworkflows\r\nHost: evil")).toThrow(
      /control characters/
    );
    expect(() => resolveSameOrigin(BASE, "/migrationworkflows\u0000")).toThrow(
      /control characters/
    );
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("encoded traversal sequences stay inside their single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: WORKFLOW }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.getWorkflow("../../migrationworkflows");
    const url = new URL(callAt(calls, 0).url);

    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/migrationworkflow/..%2F..%2Fmigrationworkflows");
    expect(url.pathname.startsWith("/migrationworkflow/")).toBe(true);
  });

  test("percent-encoded and backslash traversal payloads are neutralised", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.deleteWorkflow("%2e%2e%2f%2e%2e%2fadmin");
    await client.getTemplate("..\\..\\admin");

    const first = new URL(callAt(calls, 0).url);
    const second = new URL(callAt(calls, 1).url);
    expect(first.pathname).toBe("/migrationworkflow/%252e%252e%252f%252e%252e%252fadmin");
    expect(second.pathname).toBe("/migrationworkflowtemplate/..%5C..%5Cadmin");
    expect(first.origin).toBe(BASE);
    expect(second.origin).toBe(BASE);
  });

  test("query parameters cannot inject a second parameter or lose the fragment", () => {
    const client = createClient();
    const url = new URL(
      client.buildUrl("/workflowstepgroups?workflowId=a%26nextToken%3Devil#frag")
    );
    expect(url.origin).toBe(BASE);
    expect(url.hash).toBe("#frag");
    expect(url.searchParams.get("nextToken")).toBeNull();
    expect(url.searchParams.get("workflowId")).toBe("a&nextToken=evil");
  });
});

describe("red-team: prototype pollution", () => {
  test("dangerous keys are recognised and stripped from payloads", () => {
    expect(isDangerousKey("__proto__")).toBe(true);
    expect(isDangerousKey("constructor")).toBe(true);
    expect(isDangerousKey("prototype")).toBe(true);
    expect(isDangerousKey("name")).toBe(false);

    const hostile = JSON.parse(
      '{"safe":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as JsonObject;
    const clean = sanitizeJsonValue(hostile) as JsonObject;
    expect(Object.keys(clean)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("request bodies are sent without prototype-mutating keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: WORKFLOW }));
    const client = new MigrationHubOrchestratorClient({ fetch });
    const hostile = JSON.parse(
      '{"name":"w","templateId":"t","applicationConfigurationId":"a","inputParameters":{},"__proto__":{"polluted":true}}'
    ) as CreateWorkflowRequest;

    await client.createWorkflow(hostile);

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(Object.keys(sent)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("response bodies cannot pollute Object.prototype", () => {
    const parsed = parseJsonSafely('{"__proto__":{"polluted":true},"ok":1}') as JsonObject;
    expect(Object.keys(parsed)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(parseJsonSafely("")).toBeUndefined();
    expect(parseJsonSafely("not json")).toBe("not json");
  });

  test("MCP record schemas reject __proto__ and constructor keys", () => {
    const tagSchema = findTool("TagResource")?.inputSchema;
    expect(tagSchema?.safeParse({ resourceArn: ARN, tags: { team: "migration" } }).success).toBe(true);
    const protoPayload = JSON.parse('{"__proto__":"evil"}') as Record<string, string>;
    expect(tagSchema?.safeParse({ resourceArn: ARN, tags: protoPayload }).success).toBe(false);
    expect(tagSchema?.safeParse({ resourceArn: ARN, tags: { constructor: "evil" } }).success).toBe(
      false
    );
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header values with CR/LF/NUL are rejected before any request", () => {
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Evil: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(/control characters/);
    expect(() => assertSafeHeader("Bad Name", "v")).toThrow(/Invalid header name/);
    expect(() => assertSafeHeader("X-Test", "v".repeat(9000))).toThrow(/too long/);
    expect(
      () => new MigrationHubOrchestratorClient({ headers: { "X-Auth": "t\r\nHost: evil" } })
    ).toThrow(/control characters/);
  });

  test("per-request header overrides are validated too", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await expect(
      client.getWorkflow(WORKFLOW, { headers: { "X-Trace": "ok\r\nX-Injected: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and payload denial of service", () => {
  test("oversized and deeply nested payloads are rejected without recursion", () => {
    expect(() => assertBoundedPayload(nest(40))).toThrow(/maximum nesting depth/);
    expect(() => assertBoundedPayload({ blob: "a".repeat(70_000) })).toThrow(/oversized string/);
    expect(() => assertBoundedPayload({ blob: "a".repeat(2_000_000) })).toThrow(
      /maximum serialized size/
    );
    expect(() => assertBoundedPayload(nest(3))).not.toThrow();
  });

  test("MCP handlers reject deep and oversized input before touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await expect(callTool("GetWorkflow", nest(40), client)).rejects.toThrow(/nesting depth/);
    await expect(callTool("GetWorkflow", { id: "a".repeat(50_000) }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("catastrophic-backtracking ARN and token inputs are rejected quickly", () => {
    const arnSchema = findTool("ListTagsForResource")?.inputSchema;
    const hostileArn = `arn:aws:migrationhub-orchestrator:${"-".repeat(5000)}`;
    const hostileToken = "a".repeat(200_000);

    const started = Date.now();
    expect(arnSchema?.safeParse({ resourceArn: hostileArn }).success).toBe(false);
    expect(findTool("ListPlugins")?.inputSchema.safeParse({ nextToken: hostileToken }).success).toBe(
      false
    );
    expect(
      findTool("ListWorkflows")?.inputSchema.safeParse({ name: "n".repeat(200_000) }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("secrets are redacted from messages", () => {
    const message =
      "failed Authorization: Bearer abc.def.ghi with X-Amz-Security-Token=sekret and ?token=leak";
    const redacted = redactMessage(message);
    expect(redacted).not.toContain("abc.def.ghi");
    expect(redacted).not.toContain("sekret");
    expect(redacted).not.toContain("leak");
    expect(redacted).toContain("[REDACTED]");
    expect(redactMessage("x".repeat(900)).length).toBeLessThan(600);
  });

  test("transport errors never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error("socket closed while sending Bearer super-secret-token");
    });
    const client = new MigrationHubOrchestratorClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.startWorkflow(WORKFLOW);
    } catch (error) {
      caught = error;
    }
    const message = caught instanceof Error ? caught.message : String(caught);
    expect(message).not.toContain("super-secret-token");
    expect(message).toContain("[REDACTED]");
  });

  test("API errors expose only the status, never credentials", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "Bearer leaked-token-123" }, 403)
    );
    const client = new MigrationHubOrchestratorClient({ fetch });

    let caught: unknown;
    try {
      await client.getWorkflow(WORKFLOW);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MigrationHubOrchestratorApiError);
    const apiError = caught as MigrationHubOrchestratorApiError;
    expect(apiError.message).not.toContain("leaked-token-123");
    expect(apiError.message).toBe("HTTP 403 for GetWorkflow");
  });

  test("concurrent refreshes collapse into exactly one token request", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5);
      });
      return `token-${refreshes}`;
    });

    const tokens = await Promise.all(Array.from({ length: 12 }, () => provider.getToken()));

    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");

    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });
});
