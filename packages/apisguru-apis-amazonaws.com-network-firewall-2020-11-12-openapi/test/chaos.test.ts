import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  NetworkFirewallApiError,
  NetworkFirewallClient,
  type JsonObject,
} from "../src/client";
import { callTool } from "../src/mcp";
import { hang, ok, reply, startChaosServer, type ChaosServer } from "./chaos-server";

let server: ChaosServer;

beforeEach(() => {
  server = startChaosServer();
});

afterEach(() => {
  server.stop();
});

function client(config: { maxRetries?: number; timeoutMs?: number } = {}): NetworkFirewallClient {
  return new NetworkFirewallClient({
    baseUrl: server.url,
    maxRetries: config.maxRetries ?? 2,
    timeoutMs: config.timeoutMs ?? 1_000,
  });
}

function requestAt(index: number): { target: string | null; url: string; body: string } {
  const entry = server.requests[index];
  if (entry === undefined) {
    throw new Error(`no request recorded at index ${index}`);
  }
  return entry;
}

async function capture(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to fail");
}

async function statusOf(run: () => Promise<unknown>): Promise<number> {
  const caught = await capture(run);
  return caught instanceof NetworkFirewallApiError ? caught.status : -1;
}

describe("chaos: rate limiting and Retry-After", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    server.enqueue(
      reply(429, { "Retry-After": "0" }, "slow down"),
      ok({ Firewall: { FirewallId: "f1" } })
    );
    const res = await client().describeFirewall({ FirewallName: "edge" });

    expect((res.Firewall as JsonObject).FirewallId).toBe("f1");
    expect(server.requests).toHaveLength(2);
  });

  test("honours a fractional Retry-After instead of the exponential default", async () => {
    server.enqueue(reply(429, { "Retry-After": "0.05" }, "slow"), ok({ done: true }));
    const started = Date.now();
    await client().tagResource({
      ResourceArn: "arn:aws:network-firewall:us-east-1:1:rule-group/g",
    });

    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(server.requests).toHaveLength(2);
  });

  test("clamps an oversized Retry-After instead of sleeping for an hour", async () => {
    server.enqueue(reply(429, { "Retry-After": "3600" }), ok({ done: true }));
    const started = Date.now();
    await client().describeFirewall({ FirewallName: "edge" });

    expect(Date.now() - started).toBeLessThan(3_000);
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is an HTTP-date in the past", async () => {
    server.enqueue(
      reply(429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      ok({ done: true })
    );
    const started = Date.now();
    await client().describeFirewall({ FirewallName: "edge" });

    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is garbage", async () => {
    server.enqueue(reply(429, { "Retry-After": "soon-ish" }), ok({ done: true }));
    await client().describeFirewall({ FirewallName: "edge" });

    expect(server.requests).toHaveLength(2);
  });

  test("surfaces a 429 once retries are exhausted", async () => {
    server.enqueue(reply(429, { "Retry-After": "0" }), reply(429, { "Retry-After": "0" }));
    const status = await statusOf(() => client({ maxRetries: 1 }).listFirewalls());

    expect(status).toBe(429);
    expect(server.requests).toHaveLength(2);
  });

  test("does not retry a 429 when maxRetries is zero", async () => {
    server.enqueue(reply(429, { "Retry-After": "0" }));
    const status = await statusOf(() => client({ maxRetries: 0 }).listFirewalls());

    expect(status).toBe(429);
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: transient outages", () => {
  test("retries 502 and succeeds", async () => {
    server.enqueue(reply(502, {}, "bad gateway"), ok({ RuleGroup: { RuleGroupId: "r1" } }));
    const res = await client().createRuleGroup({ RuleGroupName: "g" });

    expect((res.RuleGroup as JsonObject).RuleGroupId).toBe("r1");
    expect(server.requests).toHaveLength(2);
  });

  test("retries 503 and succeeds", async () => {
    server.enqueue(reply(503, {}, "unavailable"), ok({ FirewallPolicy: { FirewallPolicyId: "p1" } }));
    const res = await client().createFirewallPolicy({ FirewallPolicyName: "p" });

    expect((res.FirewallPolicy as JsonObject).FirewallPolicyId).toBe("p1");
    expect(server.requests).toHaveLength(2);
  });

  test("retries 504 and succeeds", async () => {
    server.enqueue(reply(504, {}, "gateway timeout"), ok({ TLSInspectionConfiguration: {} }));
    const res = await client().createTLSInspectionConfiguration({
      TLSInspectionConfigurationName: "t",
    });

    expect(res.TLSInspectionConfiguration).toEqual({});
    expect(server.requests).toHaveLength(2);
  });

  test("retries 500 and succeeds", async () => {
    server.enqueue(reply(500, {}, "boom"), ok({ Firewall: {} }));
    await client().describeFirewall({ FirewallName: "edge" });

    expect(server.requests).toHaveLength(2);
  });

  test("walks a 429/502/503/504 storm and then succeeds", async () => {
    server.enqueue(
      reply(429, { "Retry-After": "0" }),
      reply(502),
      reply(503),
      reply(504),
      ok({ final: true })
    );
    const res = await client({ maxRetries: 4 }).describeRuleGroup({ RuleGroupName: "g" });

    expect(res.final).toBe(true);
    expect(server.requests).toHaveLength(5);
  });

  test("surfaces the last transient status after exhausting retries", async () => {
    server.enqueue(reply(502), reply(503), reply(504));
    const status = await statusOf(() => client({ maxRetries: 2 }).describeFirewallPolicy());

    expect(status).toBe(504);
    expect(server.requests).toHaveLength(3);
  });

  test("does not retry a non-retryable 400", async () => {
    server.enqueue(reply(400, {}, JSON.stringify({ __type: "InvalidRequestException" })));
    const status = await statusOf(() => client().deleteRuleGroup({ RuleGroupName: "g" }));

    expect(status).toBe(400);
    expect(server.requests).toHaveLength(1);
  });

  test("keeps the operation id in the error message", async () => {
    server.enqueue(reply(400, {}, ""));
    await expect(client().deleteFirewall({ FirewallName: "edge" })).rejects.toThrow("DeleteFirewall");
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: payload edge cases", () => {
  test("returns the raw text when the body is malformed JSON", async () => {
    server.enqueue(reply(200, {}, "{not json"));
    const res = await client().describeResourcePolicy({ ResourceArn: "arn:aws:x" });

    expect(res as unknown).toBe("{not json");
  });

  test("returns undefined for an empty 204 response", async () => {
    server.enqueue({ status: 204 });
    const res = await client().deleteFirewallPolicy({ FirewallPolicyName: "p" });

    expect(res).toBeUndefined();
  });

  test("returns undefined for an empty 200 response", async () => {
    server.enqueue(reply(200, {}, ""));
    const res = await client().untagResource({ ResourceArn: "arn:aws:x", TagKeys: ["a"] });

    expect(res).toBeUndefined();
  });

  test("summarises and redacts an error body carrying a credential", async () => {
    const fakeKey = `AKIA${"ABCDEFGHIJKLMNOP"}`;
    server.enqueue(
      reply(400, {}, JSON.stringify({ __type: "AccessDenied", Message: `no ${fakeKey}` }))
    );
    const caught = await capture(() =>
      client().putResourcePolicy({ ResourceArn: "arn:aws:x", Policy: "{}" })
    );

    expect(caught).toBeInstanceOf(NetworkFirewallApiError);
    const apiError = caught as NetworkFirewallApiError;
    expect(String((apiError.body as JsonObject).Message)).not.toContain(fakeKey);
  });

  test("keeps pagination parameters on the wire through retries", async () => {
    server.enqueue(reply(503), ok({ Firewalls: [] }));
    await client().listFirewalls({ MaxResults: "5", NextToken: "t1" });

    const url = new URL(requestAt(1).url);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
  });

  test("sends the X-Amz-Target header and the JSON body on every attempt", async () => {
    server.enqueue(reply(503), ok({}));
    await client().createFirewall({ FirewallName: "edge" });

    expect(server.requests).toHaveLength(2);
    for (let i = 0; i < 2; i += 1) {
      const entry = requestAt(i);
      expect(entry.target).toBe("NetworkFirewall_20201112.CreateFirewall");
      expect(JSON.parse(entry.body) as JsonObject).toEqual({ FirewallName: "edge" });
    }
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging response through the timeout", async () => {
    server.enqueue(hang(300));
    const started = Date.now();
    await expect(
      client({ timeoutMs: 20, maxRetries: 0 }).describeLoggingConfiguration({ FirewallName: "edge" })
    ).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("aborts an external signal while the request hangs", async () => {
    server.enqueue(hang(300));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const c = new NetworkFirewallClient({
      baseUrl: server.url,
      maxRetries: 0,
      signal: controller.signal,
    });

    await expect(c.describeFirewall({ FirewallName: "edge" })).rejects.toThrow();
    expect(controller.signal.aborted).toBe(true);
  });

  test("a per-request signal replaces an aborted client signal", async () => {
    server.enqueue(ok({ Firewall: { FirewallId: "fresh" } }));
    const aborted = new AbortController();
    aborted.abort();
    const c = new NetworkFirewallClient({
      baseUrl: server.url,
      maxRetries: 0,
      signal: aborted.signal,
    });
    const perRequest = new AbortController();

    const res = await c.describeFirewall({ FirewallName: "edge" }, { signal: perRequest.signal });

    expect((res.Firewall as JsonObject).FirewallId).toBe("fresh");
    expect(server.requests).toHaveLength(1);
  });

  test("a slow but in-budget response still resolves", async () => {
    server.enqueue({ status: 200, body: JSON.stringify({ slow: true }), delayMs: 30 });
    const res = await client({ timeoutMs: 1_000 }).describeFirewall({ FirewallName: "edge" });

    expect(res.slow).toBe(true);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP handler rides through a transient 503", async () => {
    server.enqueue(reply(503), ok({ Firewall: { FirewallId: "m1" } }));
    const res = (await callTool("DescribeFirewall", { FirewallName: "edge" }, client())) as JsonObject;

    expect((res.Firewall as JsonObject).FirewallId).toBe("m1");
    expect(server.requests).toHaveLength(2);
  });

  test("MCP handler rejects invalid input before any request", async () => {
    await expect(callTool("DeleteResourcePolicy", {}, client())).rejects.toThrow(/Invalid input/);
    expect(server.requests).toHaveLength(0);
  });

  test("concurrent calls each receive their own scripted response", async () => {
    server.enqueue(ok({ id: 1 }), ok({ id: 2 }));
    const c = client();
    const [a, b] = await Promise.all([
      c.describeFirewall({ FirewallName: "a" }),
      c.describeFirewall({ FirewallName: "b" }),
    ]);

    expect(new Set([a.id, b.id])).toEqual(new Set([1, 2]));
    expect(server.requests).toHaveLength(2);
  });
});
