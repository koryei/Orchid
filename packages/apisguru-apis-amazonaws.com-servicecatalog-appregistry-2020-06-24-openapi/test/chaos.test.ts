import { describe, expect, test } from "bun:test";
import { AppRegistryApiError, AppRegistryClient } from "../src/client";
import { APP_ARN, BASE, callAt, empty, hanging, json, mockFetch, raw } from "./chaos-helpers";

describe("chaos: rate limits and transient outages", () => {
  test("429 honours Retry-After and the retry succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        return raw("slow down", 429, { "Retry-After": "0" });
      }
      return json({ configuration: { tagQueryConfiguration: { tagKey: "app" } } });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 2 });

    const res = await client.getConfiguration();

    expect(res.configuration?.tagQueryConfiguration?.tagKey).toBe("app");
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 1).url).toBe(callAt(calls, 0).url);
  });

  test("a 429 without Retry-After still backs off and is retried", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch(() => {
      attempts += 1;
      return attempts === 1 ? raw("busy", 429) : json({ applications: [] });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    const res = await client.listApplications();

    expect(res.applications).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("502, 503 and 504 are each retried then succeed", async () => {
    for (const status of [502, 503, 504]) {
      let attempts = 0;
      const { fetch, calls } = mockFetch(() => {
        attempts += 1;
        if (attempts === 1) {
          return raw("outage", status);
        }
        return json({ id: "abc123", name: "my-app" });
      });
      const client = new AppRegistryClient({ fetch, maxRetries: 1 });

      const res = await client.getApplication({ application: "my-app" });

      expect(res.name).toBe("my-app");
      expect(calls).toHaveLength(2);
    }
  });

  test("a 500 is retried too, since it is in the retryable set", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch(() => {
      attempts += 1;
      return attempts === 1 ? raw("boom", 500) : json({ tags: { env: "prod" } });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    const res = await client.listTagsForResource({ resourceArn: APP_ARN });

    expect(res.tags?.env).toBe("prod");
    expect(calls).toHaveLength(2);
  });

  test("a persistent 503 exhausts maxRetries and surfaces the last status", async () => {
    const { fetch, calls } = mockFetch(() => raw("unavailable", 503));
    const client = new AppRegistryClient({ fetch, maxRetries: 3 });

    let caught: unknown;
    try {
      await client.getConfiguration();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppRegistryApiError);
    expect((caught as AppRegistryApiError).status).toBe(503);
    expect(calls).toHaveLength(4);
    expect((caught as AppRegistryApiError).body).toBe("unavailable");
  });

  test("maxRetries 0 makes a single attempt", async () => {
    const { fetch, calls } = mockFetch(() => raw("nope", 429, { "Retry-After": "0" }));
    const client = new AppRegistryClient({ fetch, maxRetries: 0 });

    await expect(client.getConfiguration()).rejects.toBeInstanceOf(AppRegistryApiError);
    expect(calls).toHaveLength(1);
  });

  test("a 404 is not retried", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 404)
    );
    const client = new AppRegistryClient({ fetch, maxRetries: 3 });

    await expect(client.getApplication({ application: "nope" })).rejects.toThrow(/HTTP 404/);
    expect(calls).toHaveLength(1);
  });

  test("a network failure is retried and then succeeds", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch(() => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed");
      }
      return json({ actionTaken: "NO_ACTION" });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    const res = await client.syncResource({ resourceType: "CFN_STACK", resource: "stack" });

    expect(res.actionTaken).toBe("NO_ACTION");
    expect(calls).toHaveLength(2);
  });

  test("a persistent network failure is rethrown after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new TypeError("connection refused");
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 2 });

    await expect(client.getConfiguration()).rejects.toThrow(/connection refused/);
    expect(calls).toHaveLength(3);
  });

  test("stateful mock: a flaky server recovers after a burst of failures", async () => {
    const script: number[] = [429, 502, 503, 504, 200];
    const { fetch, calls } = mockFetch((_call, index) => {
      const status = script[index] ?? 200;
      return status === 200 ? json({ id: "abc123" }) : raw("retry", status, { "Retry-After": "0" });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 4 });

    const res = await client.getApplication({ application: "app" });

    expect(res.id).toBe("abc123");
    expect(calls).toHaveLength(5);
    expect(new URL(callAt(calls, 4).url).origin).toBe(BASE);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the client timeout", async () => {
    const { fetch, calls } = mockFetch((call) => hanging(call.signal));
    const client = new AppRegistryClient({ fetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getConfiguration()).rejects.toThrow(/aborted|abort/i);
    expect(calls).toHaveLength(1);
    expect(callAt(calls, 0).signal?.aborted).toBe(true);
  });

  test("a timeout is retried when retries remain", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch((call) => {
      attempts += 1;
      if (attempts === 1) {
        return hanging(call.signal);
      }
      return json({ configuration: {} });
    });
    const client = new AppRegistryClient({ fetch, timeoutMs: 5, maxRetries: 1 });

    const res = await client.getConfiguration();

    expect(res.configuration).toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("an already-aborted external signal stops the request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch((call) => hanging(call.signal));
    const client = new AppRegistryClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });

    await expect(client.getConfiguration()).rejects.toThrow(/aborted|abort/i);
    expect(calls).toHaveLength(0);
  });

  test("aborting mid-flight rejects even with retries left", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch((call) => hanging(call.signal));
    const client = new AppRegistryClient({ fetch, maxRetries: 3 });
    const pending = client.getConfiguration({ signal: controller.signal });
    setTimeout(() => controller.abort(), 2);

    await expect(pending).rejects.toThrow(/aborted|abort/i);
    expect(calls).toHaveLength(1);
  });

  test("a tight timeout keeps a hanging server from blocking the caller", async () => {
    const { fetch, calls } = mockFetch((call) => hanging(call.signal));
    const client = new AppRegistryClient({ fetch, timeoutMs: 5, maxRetries: 2 });
    const started = Date.now();

    await expect(client.getConfiguration()).rejects.toThrow(/aborted|abort/i);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: error bodies", () => {
  test("a non-JSON error body is kept on the AppRegistryApiError", async () => {
    const { fetch } = mockFetch(() => raw("<html>gateway timeout</html>", 400));
    const client = new AppRegistryClient({ fetch });

    let caught: unknown;
    try {
      await client.getConfiguration();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppRegistryApiError);
    expect((caught as AppRegistryApiError).status).toBe(400);
    expect((caught as AppRegistryApiError).body).toBe("<html>gateway timeout</html>");
  });

  test("a prototype-bearing response body is refused", async () => {
    const { fetch } = mockFetch(() => raw('{"__proto__":{"polluted":true}}', 200));
    const client = new AppRegistryClient({ fetch });

    await expect(client.getConfiguration()).rejects.toThrow(/Rejected unsafe input/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("an oversized response body is refused by the guard budget", async () => {
    const huge = JSON.stringify({ blob: "a".repeat(20_000) });
    const { fetch } = mockFetch(() => raw(huge, 200));
    const client = new AppRegistryClient({ fetch });

    await expect(client.getConfiguration()).rejects.toThrow(/oversized string/);
  });

  test("every endpoint survives a 204 empty response", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const client = new AppRegistryClient({ fetch });
    const dispatches: Array<() => Promise<unknown>> = [
      () => client.associateAttributeGroup({ application: "a", attributeGroup: "g" }),
      () => client.disassociateAttributeGroup({ application: "a", attributeGroup: "g" }),
      () => client.associateResource({ application: "a", resourceType: "CFN_STACK", resource: "r" }),
      () =>
        client.disassociateResource({ application: "a", resourceType: "CFN_STACK", resource: "r" }),
      () =>
        client.getAssociatedResource({ application: "a", resourceType: "CFN_STACK", resource: "r" }),
      () => client.createApplication({ name: "n", clientToken: "t" }),
      () => client.listApplications(),
      () => client.createAttributeGroup({ name: "n", attributes: "{}", clientToken: "t" }),
      () => client.listAttributeGroups(),
      () => client.deleteApplication({ application: "a" }),
      () => client.getApplication({ application: "a" }),
      () => client.updateApplication({ application: "a" }, { name: "n" }),
      () => client.deleteAttributeGroup({ attributeGroup: "g" }),
      () => client.getAttributeGroup({ attributeGroup: "g" }),
      () => client.updateAttributeGroup({ attributeGroup: "g" }, { name: "n" }),
      () => client.getConfiguration(),
      () => client.putConfiguration({ configuration: {} }),
      () => client.listAssociatedAttributeGroups({ application: "a" }),
      () => client.listAssociatedResources({ application: "a" }),
      () => client.listAttributeGroupsForApplication({ application: "a" }),
      () => client.listTagsForResource({ resourceArn: APP_ARN }),
      () => client.tagResource({ resourceArn: APP_ARN, tags: { env: "p" } }),
      () => client.syncResource({ resourceType: "CFN_STACK", resource: "r" }),
      () => client.untagResource({ resourceArn: APP_ARN, tagKeys: ["env"] }),
    ];

    const results = await Promise.all(dispatches.map((dispatch) => dispatch()));

    expect(results).toHaveLength(24);
    expect(results.every((result) => result === undefined)).toBe(true);
  });
});
