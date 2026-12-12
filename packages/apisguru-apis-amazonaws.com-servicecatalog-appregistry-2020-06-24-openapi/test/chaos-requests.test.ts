import { describe, expect, test } from "bun:test";
import { AppRegistryClient } from "../src/client";
import { APP_ARN, callAt, json, mockFetch, raw, SECRET } from "./chaos-helpers";

const BASE = "https://servicecatalog-appregistry.us-east-1.amazonaws.com";

describe("chaos: request serialisation", () => {
  test("a JSON body is sent for write operations and omitted for reads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await client.createApplication({ name: "app", clientToken: "t1" });
    await client.getApplication({ application: "app" });
    await client.updateApplication({ application: "app" }, { description: "d" });

    expect(callAt(calls, 0).method).toBe("POST");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ name: "app", clientToken: "t1" });
    expect(callAt(calls, 1).body).toBeUndefined();
    expect(callAt(calls, 2).method).toBe("PATCH");
    expect(JSON.parse(callAt(calls, 2).body ?? "{}")).toEqual({ description: "d" });
  });

  test("default headers are present on every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await client.listApplications();
    await client.syncResource({ resourceType: "CFN_STACK", resource: "r" });

    for (const call of calls) {
      expect(call.headers.get("Content-Type")).toBe("application/json");
      expect(call.headers.get("Accept")).toBe("application/json");
    }
  });

  test("per-request headers override client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch, headers: { "X-Trace": "client" } });

    await client.getConfiguration({ headers: { "X-Trace": "request" } });

    expect(callAt(calls, 0).headers.get("X-Trace")).toBe("request");
  });

  test("query parameters are repeated for array values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await client.untagResource({ resourceArn: APP_ARN, tagKeys: ["a", "b", "c"] });

    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b", "c"]);
    expect(url.origin).toBe(BASE);
  });

  test("an empty tagKeys array sends no query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await client.untagResource({ resourceArn: APP_ARN, tagKeys: [] });

    expect(new URL(callAt(calls, 0).url).search).toBe("");
  });

  test("pagination parameters are dropped when undefined", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await client.listAssociatedResources({ application: "app" });

    expect(new URL(callAt(calls, 0).url).search).toBe("");
  });

  test("a caller authorization header is redacted from a failure", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad ${SECRET}` }, 401));
    const client = new AppRegistryClient({ fetch, maxRetries: 0 });

    let body = "";
    try {
      await client.listTagsForResource(
        { resourceArn: APP_ARN },
        { headers: { Authorization: `Bearer ${SECRET}` } }
      );
    } catch (error) {
      body = JSON.stringify((error as { body?: unknown }).body);
    }
    expect(body).not.toContain(SECRET);
  });
});
