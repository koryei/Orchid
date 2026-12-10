import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SavingsPlansApiError,
  SavingsPlansClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://savingsplans.us-east-1.amazonaws.com";
const ARN = "arn:aws:savingsplans:us-east-1:123456789012:savingsplan/12345678-1234-1234-8234-123456789012";

describe("SavingsPlansClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/DescribeSavingsPlans")).toBe(
      `${BASE}/DescribeSavingsPlans`
    );
    expect(new SavingsPlansClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://savingsplans.eu-west-1.amazonaws.com/"
    );
  });

  test("createSavingsPlan POSTs JSON with the service target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ savingsPlanId: "sp-1" }));
    const client = new SavingsPlansClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createSavingsPlan({
      savingsPlanOfferingId: "offering-1",
      commitment: "10.5",
      tags: { team: "billing" },
    });

    expect(res.savingsPlanId).toBe("sp-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/CreateSavingsPlan`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSSavingsPlans.CreateSavingsPlan");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.savingsPlanOfferingId).toBe("offering-1");
    expect(sent.commitment).toBe("10.5");
    expect((sent.tags as JsonObject).team).toBe("billing");
  });

  test("describeSavingsPlans forwards ids, states and filters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        savingsPlans: [{ savingsPlanId: "sp-1", state: "active", commitment: "1.000" }],
        nextToken: "tok",
      })
    );
    const client = new SavingsPlansClient({ fetch });

    const res = await client.describeSavingsPlans({
      savingsPlanIds: ["sp-1"],
      states: ["active"],
      filters: [{ name: "region", values: ["us-east-1"] }],
      maxResults: 10,
    });

    expect(res.savingsPlans?.[0]?.state).toBe("active");
    expect(res.nextToken).toBe("tok");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.states).toEqual(["active"]);
    expect((sent.filters as JsonObject[])[0]?.name).toBe("region");
    expect(sent.maxResults).toBe(10);
  });

  test("describeSavingsPlanRates and offering queries hit their own paths", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.endsWith("/DescribeSavingsPlanRates")
        ? json({ savingsPlanId: "sp-1", searchResults: [{ rate: "0.1", unit: "Hrs" }] })
        : json({ searchResults: [{ offeringId: "o-1", planType: "Compute" }], nextToken: "n" })
    );
    const client = new SavingsPlansClient({ fetch });

    const rates = await client.describeSavingsPlanRates({ savingsPlanId: "sp-1" });
    const offerings = await client.describeSavingsPlansOfferings({
      planTypes: ["Compute"],
      productType: "EC2",
    });
    const offeringRates = await client.describeSavingsPlansOfferingRates({
      products: ["Lambda"],
      serviceCodes: ["AWSLambda"],
    });

    expect(rates.searchResults?.[0]?.unit).toBe("Hrs");
    expect(offerings.searchResults?.[0]?.planType).toBe("Compute");
    expect(offeringRates.nextToken).toBe("n");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/DescribeSavingsPlanRates",
      "/DescribeSavingsPlansOfferings",
      "/DescribeSavingsPlansOfferingRates",
    ]);
  });

  test("deleteQueuedSavingsPlan returns an empty payload on 200", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SavingsPlansClient({ fetch });

    const res = await client.deleteQueuedSavingsPlan({ savingsPlanId: "sp-1" });

    expect(res).toEqual({});
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ savingsPlanId: "sp-1" });
  });

  test("tag helpers round-trip resource ARNs and tag maps", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.endsWith("/ListTagsForResource")
        ? json({ tags: { env: "prod" } })
        : json({})
    );
    const client = new SavingsPlansClient({ fetch });

    const listed = await client.listTagsForResource({ resourceArn: ARN });
    await client.tagResource({ resourceArn: ARN, tags: { env: "prod" } });
    await client.untagResource({ resourceArn: ARN, tagKeys: ["env"] });

    expect(listed.tags?.env).toBe("prod");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/ListTagsForResource",
      "/TagResource",
      "/UntagResource",
    ]);
    expect((JSON.parse(callAt(calls, 2).body ?? "{}") as JsonObject).tagKeys).toEqual(["env"]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ savingsPlanId: "sp-1" });
    });
    const client = new SavingsPlansClient({ fetch, maxRetries: 2 });

    const res = await client.createSavingsPlan({
      savingsPlanOfferingId: "o-1",
      commitment: "1.000",
    });

    expect(res.savingsPlanId).toBe("sp-1");
    expect(calls).toHaveLength(2);
  });

  test("throws SavingsPlansApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "not found", __type: "ResourceNotFoundException" }, 480)
    );
    const client = new SavingsPlansClient({ fetch });

    let caught: unknown;
    try {
      await client.describeSavingsPlans({ savingsPlanIds: ["missing"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SavingsPlansApiError);
    const apiError = caught as SavingsPlansApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SavingsPlansClient({ fetch, maxRetries: 1 });

    await expect(client.describeSavingsPlans({})).rejects.toBeInstanceOf(SavingsPlansApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SavingsPlansClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeSavingsPlans({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SavingsPlansClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.tagResource({ resourceArn: ARN, tags: {} })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/TagResource")).toBe(`${BASE}/TagResource`);
  });

  test("appendQuery keeps existing query strings and fragments intact", () => {
    expect(appendQuery("/TagResource", { a: undefined })).toBe("/TagResource");
    expect(appendQuery("/TagResource", { a: "1" })).toBe("/TagResource?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 9 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("CreateSavingsPlan")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateSavingsPlan")?.inputSchema.safeParse({
        savingsPlanOfferingId: "o-1",
        commitment: "1.25",
      }).success
    ).toBe(true);
    expect(
      findTool("CreateSavingsPlan")?.inputSchema.safeParse({
        savingsPlanOfferingId: "o-1",
        commitment: "not-a-number",
      }).success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "nope" }).success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: ARN }).success
    ).toBe(true);
    expect(findTool("DescribeSavingsPlans")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("DescribeSavingsPlans")?.inputSchema.safeParse({ states: ["bogus"] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new SavingsPlansClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: ARN }, client);

    expect((res as { tags?: JsonObject }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/ListTagsForResource`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SavingsPlansClient({ fetch });

    await expect(callTool("DeleteQueuedSavingsPlan", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
