import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderValue,
  type FetchLike,
  type QueryValue,
  type Workflow,
} from "../src/client";
import { createMcpTools } from "../src/mcp";
import { RESOURCE_GROUP, SUB_ID, WF_TEMPLATE, WORKFLOW, WORKFLOW_NAME } from "./fixtures";

interface Recorded {
  url: URL;
  headers: Headers;
}

function mockFetch(handler: (url: URL) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, headers: new Headers(init?.headers) });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const WF_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  workflowName: WORKFLOW_NAME,
} as const;

describe("redteam: SSRF and origin override", () => {
  test("refuses base URLs that carry credentials or a non-HTTP scheme", () => {
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com:secret@evil.test" }).buildUrl("/x")).toThrow(
      "SSRF"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("refuses absolute URLs and host fragments in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "https://evil.test/x" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "evil.test@management.azure.com" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "sub:8080" })).toThrow(
      "Unsafe path parameter"
    );
    const safe = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB_ID });
    expect(safe.origin).toBe("https://management.azure.com");
    expect(safe.pathname).toBe(`/subscriptions/${SUB_ID}`);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded separators, backslashes and NUL bytes", () => {
    const client = new OrchidClient();
    const hostile = ["../other", "..%2f..%2fadmin", "%2e%2e", "a/b", "a\\b", "a%5cb", "a\0b", ".."];
    for (const value of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: value })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("encodes a legitimate resource group name without collapsing the path", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(WF_TEMPLATE, { ...WF_PARAMS, resourceGroupName: "rg name" });
    expect(url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.Logic/workflows/${WORKFLOW_NAME}`
    );
    expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in JSON bodies", () => {
    const protoPayload = JSON.parse('{"properties":{"definition":{"__proto__":{"polluted":true}}}}') as unknown;
    expect(() => assertSafePayload(protoPayload)).toThrow("Unsafe object key: __proto__");
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => assertSafePayload(ctorPayload)).toThrow("Unsafe object key: constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses polluting keys in query objects", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"1"}') as unknown as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", {}, query)).toThrow("Unsafe query parameter");
    const ctorQuery = JSON.parse('{"constructor":"1"}') as unknown as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", {}, ctorQuery)).toThrow("Unsafe query parameter");
  });

  test("the SDK refuses a polluted body before calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKFLOW));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"properties":{"definition":{"__proto__":{"polluted":true}}}}') as unknown;
    await expect(client.workflowsCreateOrUpdate(WF_PARAMS, body as unknown as Workflow)).rejects.toThrow(
      "Unsafe object key"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in custom header values before any request is sent", async () => {
    expect(() => sanitizeHeaderValue("ok\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("ok\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    const { fetch, calls } = mockFetch(() => json(WORKFLOW));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(client.workflowsGet(WF_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("refuses CRLF in the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKFLOW));
    const client = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.workflowsGet(WF_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads in MCP schemas", () => {
  const tools = createMcpTools(new OrchidClient());
  const bodyTool = tools.find((entry) => entry.name === "workflows_create_or_update");
  const listTool = tools.find((entry) => entry.name === "workflow_runs_list");
  const versionTool = tools.find((entry) => entry.name === "workflow_versions_get");

  test("refuses deeply nested JSON bodies quickly", () => {
    if (!bodyTool) {
      throw new Error("workflows_create_or_update tool missing");
    }
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 5000; i += 1) {
      deep = { next: deep };
    }
    const started = Date.now();
    const parsed = bodyTool.inputSchema.safeParse({ ...WF_PARAMS, body: { properties: { definition: deep } } });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("refuses oversized arrays, giant filters and over-long path segments", () => {
    if (!bodyTool || !listTool || !versionTool) {
      throw new Error("expected tools missing");
    }
    const hugeArray = { properties: { definition: { items: new Array(1000).fill("x") } } };
    expect(bodyTool.inputSchema.safeParse({ ...WF_PARAMS, body: hugeArray }).success).toBe(false);
    expect(listTool.inputSchema.safeParse({ ...WF_PARAMS, filter: "a".repeat(100_000) }).success).toBe(false);
    expect(versionTool.inputSchema.safeParse({ ...WF_PARAMS, versionId: "a".repeat(200) }).success).toBe(false);
    expect(versionTool.inputSchema.safeParse({ ...WF_PARAMS, versionId: "../../secrets" }).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts the bearer token from transport errors", async () => {
    const secret = "super-secret-token-9f8e";
    const failing: FetchLike = () => Promise.reject(new Error(`connect failed for Bearer ${secret}`));
    const client = new OrchidClient({ fetch: failing, accessToken: secret, maxRetries: 0 });
    const error = await client.workflowsGet(WF_PARAMS).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
    }
    expect(redactSecrets(`Authorization: Bearer ${secret}`)).not.toContain(secret);
  });

  test("collapses concurrent OAuth refreshes into one in-flight request", async () => {
    let refreshes = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tokenSource = async (): Promise<string> => {
      refreshes += 1;
      await gate;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json(WORKFLOW));
    const client = new OrchidClient({ fetch, accessToken: tokenSource });
    const pending = Array.from({ length: 6 }, () => client.workflowsGet(WF_PARAMS));
    release();
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(6);
    const authorizations = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(authorizations.size).toBe(1);
    expect(authorizations.has("Bearer token-1")).toBe(true);
  });
});
