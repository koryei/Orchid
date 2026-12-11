import { describe, expect, test } from "bun:test";
import { ApiError, SchedulerClient, createClient, type FetchLike, type JobDefinition } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_PAYLOAD_BYTES,
  assertSafeHeaderName,
  assertSafePathSegment,
  assertSafePayload,
  containsSecret,
  redactSecrets,
  sanitizeHeaderValue,
} from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-scheduler";
const COLLECTION = "mycollection";
const JOB = "myjob";
const SECRET_TOKEN = "sk-redteam-0123456789-abcdef";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Fetch double that records every outgoing request. */
function recordingFetch(respond: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return respond();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("redteam: SSRF and host injection", () => {
  test("hostile base URLs and origin overrides never reach fetch", () => {
    const { calls } = recordingFetch(() => json({}));
    expect(() => new SchedulerClient({ baseUrl: "ftp://metadata.internal" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new SchedulerClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/")).toThrow(
      "Credentials in base URL rejected"
    );
    expect(() => new SchedulerClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/")).toThrow("Unsupported protocol");
    const client = createClient({});
    expect(() => client.buildUrl("/providers/../../../evil")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/providers\\..\\evil")).toThrow("Path traversal segment rejected");
    const spoofed = client.buildUrl("/providers/Microsoft.Scheduler", { redirect: "https://attacker.test/x" });
    expect(spoofed.origin).toBe("https://management.azure.com");
    expect(spoofed.host).toBe("management.azure.com");
    const protocolRelative = client.buildUrl("//attacker.test/x");
    expect(protocolRelative.origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("/providers", { "api-version": "1\r\nHost: attacker.test" })).toThrow(
      "Control character rejected in query parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded traversal segments are all rejected", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = createClient({ fetch });
    const hostile = [
      "../../../etc/passwd",
      "..%2fsecrets",
      "%2e%2e",
      "%2e%2e%2f",
      "%252e%252e%252f",
      "..\\windows",
      "a/../../b",
      "job?x=1",
      "job#frag",
      "job%00",
      "job\r\nX-Injected: 1",
    ];
    for (const value of hostile) {
      await expect(client.getJob(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, value)).rejects.toThrow(
        /Path traversal segment rejected|Control character rejected/
      );
    }
    expect(calls).toHaveLength(0);
    expect(assertSafePathSegment(JOB)).toBe(JOB);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are refused and Object.prototype stays untouched", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = createClient({ fetch });
    const polluted = JSON.parse('{"properties":{"__proto__":{"isAdmin":true}}}') as JobDefinition;
    await expect(client.createOrUpdateJob(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, JOB, polluted)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"isAdmin":true}}}}') as unknown;
    expect(() => assertSafePayload(nested)).toThrow("Prototype pollution key rejected");
    const viaHeader = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => new SchedulerClient({ fetch, headers: viaHeader })).toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    const probe = {} as Record<string, unknown>;
    expect(probe["isAdmin"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a header value, header name or token is refused", async () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence in header value");
    expect(() => sanitizeHeaderValue("value\nSet-Cookie: a=b")).toThrow("Invalid CRLF sequence in header value");
    expect(() => sanitizeHeaderValue("value\u0000tail")).toThrow("Invalid CRLF sequence in header value");
    expect(() => new SchedulerClient({ headers: { "X-Trace": "a\r\nX-Evil: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => assertSafeHeaderName("X-Evil\r\nAuthorization")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("Authorization")).toThrow("Reserved header name rejected");
    expect(() => assertSafeHeaderName("Host")).toThrow("Reserved header name rejected");

    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const poisoned = new SchedulerClient({ fetch, token: `${SECRET_TOKEN}\r\nX-Evil: 1`, maxRetries: 0 });
    await expect(poisoned.listJobCollectionsBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("a good token adds exactly one Authorization header and nothing else", async () => {
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const client = new SchedulerClient({ fetch, token: SECRET_TOKEN });
    await client.listJobCollectionsBySubscription(SUBSCRIPTION);
    const call = calls[0];
    expect(call?.headers.get("Authorization")).toBe(`Bearer ${SECRET_TOKEN}`);
    expect(call?.headers.get("X-Evil")).toBeNull();
    expect([...(call?.headers.keys() ?? [])].some((key) => key.includes("evil"))).toBe(false);
  });
});

describe("redteam: ReDoS, oversized payload and deep nesting", () => {
  test("oversized filters and identifiers are refused without catastrophic backtracking", async () => {
    const tools = createMcpTools(createClient({ fetch: recordingFetch(() => json({})).fetch }));
    const listJobs = tools.find((tool) => tool.name === "jobs_list");
    if (!listJobs) {
      throw new Error("jobs_list tool missing");
    }
    const started = Date.now();
    const badFilter = await listJobs.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobCollectionName: COLLECTION,
      filter: "a".repeat(4_096),
    });
    const badName = await listJobs.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "b".repeat(4_096),
      jobCollectionName: COLLECTION,
    });
    const controlChars = await listJobs.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobCollectionName: COLLECTION,
      filter: "a\r\nb\u0000",
    });
    expect(badFilter.isError).toBe(true);
    expect(badName.isError).toBe(true);
    expect(controlChars.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested and oversized payloads are refused instead of exhausting the stack", async () => {
    const server = createMcpServer(createClient({ fetch: recordingFetch(() => json({})).fetch }));
    let deep = "1";
    for (let index = 0; index < 5_000; index += 1) {
      deep = `{"a":${deep}}`;
    }
    const nested = await server.callTool("jobs_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobCollectionName: COLLECTION,
      jobName: JOB,
      body: JSON.parse(deep),
    });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("Payload nesting too deep");

    const oversized = JSON.parse(
      `{"properties":{"action":{"request":{"body":"${"x".repeat(MAX_PAYLOAD_BYTES + 1_024)}"}}}}`
    ) as unknown;
    const tooBig = await server.callTool("jobs_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobCollectionName: COLLECTION,
      jobName: JOB,
      body: oversized,
    });
    expect(tooBig.isError).toBe(true);
    expect(tooBig.content[0]?.text).toContain("Payload too large");
  });
});

describe("redteam: token leakage and concurrent refresh races", () => {
  test("error messages redact bearer tokens, secrets and SAS signatures", async () => {
    const { fetch } = recordingFetch(() => json({ message: `invalid token ${SECRET_TOKEN}` }, 401));
    const client = new SchedulerClient({ fetch, token: SECRET_TOKEN, maxRetries: 0 });
    const error = await client.listJobCollectionsBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(containsSecret(message, SECRET_TOKEN)).toBe(false);
    expect(message).toContain("401");

    const raw = `Bearer ${SECRET_TOKEN} sig=abc123%2Fsecret client_secret=${SECRET_TOKEN}`;
    const redacted = redactSecrets(raw);
    expect(containsSecret(redacted, SECRET_TOKEN)).toBe(false);
    expect(redacted).not.toContain("abc123");
    expect(redacted).toContain("[REDACTED]");

    const server = createMcpServer(client);
    const toolError = await server.callTool("job_collections_list_by_subscription", { subscriptionId: SUBSCRIPTION });
    expect(toolError.isError).toBe(true);
    expect(containsSecret(toolError.content[0]?.text ?? "", SECRET_TOKEN)).toBe(false);
  });

  test("concurrent refreshes rotate the token exactly once and never leak or cross wires", async () => {
    let token = "token-generation-1";
    let refreshes = 0;
    let inflight: Promise<void> | null = null;
    const seen: string[] = [];
    const refresh = async (): Promise<void> => {
      if (inflight) {
        return inflight;
      }
      inflight = (async (): Promise<void> => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = `token-generation-${refreshes + 1}`;
        inflight = null;
      })();
      return inflight;
    };
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(authorization);
      if (authorization !== `Bearer ${token}`) {
        return json({ message: "expired" }, 401);
      }
      return json({ value: [] });
    };
    await Promise.all([refresh(), refresh(), refresh(), refresh()]);
    expect(refreshes).toBe(1);
    expect(token).toBe("token-generation-2");

    const client = new SchedulerClient({ fetch: fetchImpl, token, maxRetries: 0 });
    const results = await Promise.all([1, 2, 3, 4].map(() => client.listJobCollectionsBySubscription(SUBSCRIPTION)));
    expect(results).toHaveLength(4);
    expect(seen).toHaveLength(4);
    expect(new Set(seen)).toEqual(new Set([`Bearer ${token}`]));
    expect(seen.some((value) => containsSecret(value, "token-generation-1"))).toBe(false);
  });
});
