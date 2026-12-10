import { describe, expect, test } from "bun:test";
import {
  BillingConductorApiError,
  BillingConductorClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  type JsonObject,
} from "../src/client";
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

const BASE = "https://billingconductor.us-east-1.amazonaws.com";

describe("BillingConductorClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/list-billing-groups")).toBe(`${BASE}/list-billing-groups`);
    expect(new BillingConductorClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://billingconductor.eu-west-1.amazonaws.com/"
    );
  });

  test("createBillingGroup POSTs JSON and returns the created ARN", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Arn: "arn:aws:billingconductor::111122223333:billinggroup/abc" })
    );
    const client = new BillingConductorClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createBillingGroup({
      Name: "family",
      AccountGrouping: { LinkedAccountIds: ["111122223333"] },
      ComputationPreference: { PricingPlanArn: "arn:aws:billingconductor::111122223333:pricingplan/abcdefghij" },
    });

    expect(res.Arn).toContain("billinggroup/abc");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/create-billing-group`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("family");
  });

  test("updatePricingPlan uses PUT and sends the priced plan body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: "plan", Name: "renamed" }));
    const client = new BillingConductorClient({ fetch });

    const res = await client.updatePricingPlan({ Arn: "abcdefghij", Name: "renamed" });

    expect(res.Name).toBe("renamed");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/update-pricing-plan`);
  });

  test("listTagsForResource issues a GET with an encoded path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { team: "billing" } }));
    const client = new BillingConductorClient({ fetch });
    const arn = "arn:aws:billingconductor::111122223333:billinggroup/123456789012";

    const res = await client.listTagsForResource(arn);

    expect(res.Tags?.team).toBe("billing");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(arn)}`);
  });

  test("untagResource keeps the tagKeys query string and sends DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new BillingConductorClient({ fetch });

    await client.untagResource("arn:aws:bc::1:billinggroup/2", ["team", "env"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent("arn:aws:bc::1:billinggroup/2")}?tagKeys=team&tagKeys=env`
    );
  });

  test("listBillingGroups forwards pagination into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ BillingGroups: [], NextToken: "t2" }));
    const client = new BillingConductorClient({ fetch });

    const res = await client.listBillingGroups({ BillingPeriod: "2024-01" }, { MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/list-billing-groups?MaxResults=5&NextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.BillingPeriod).toBe("2024-01");
  });

  test("appendQuery leaves paths without parameters untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: ["1", "2"] })).toBe("/p?x=0&a=1&a=2#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Arn: "billing-group-arn" });
    });
    const client = new BillingConductorClient({ fetch, maxRetries: 2 });

    const res = await client.deleteBillingGroup({ Arn: "123456789012" });

    expect(res.Arn).toBe("billing-group-arn");
    expect(calls).toHaveLength(2);
  });

  test("throws BillingConductorApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new BillingConductorClient({ fetch });

    let caught: unknown;
    try {
      await client.deletePricingPlan({ Arn: "abcdefghij" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BillingConductorApiError);
    const apiError = caught as BillingConductorApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new BillingConductorClient({ fetch, maxRetries: 1 });

    await expect(client.deletePricingRule({ Arn: "abcdefghij" })).rejects.toBeInstanceOf(
      BillingConductorApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BillingConductorClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.disassociateAccounts({ Arn: "123456789012", AccountIds: ["123456789012"] })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BillingConductorClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.createPricingPlan({ Name: "plan" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("rejects CRLF injection in path parameters", () => {
    const client = createClient();
    expect(() => client.listTagsForResource("arn\r\nX-Injected: 1")).toThrow(/CRLF/);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const probe = endpoint.path.replace(/\{[^}]+\}/g, "abc").replace(/#.*$/, "");
      const url = new URL(client.buildUrl(probe));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 31 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(31);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("uses only the HTTP verbs present in the OpenAPI document", () => {
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST", "PUT"]);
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
    expect(findTool("DeleteBillingGroup")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("AssociateAccounts")?.inputSchema.safeParse({
        Arn: "123456789012",
        AccountIds: ["111122223333"],
      }).success
    ).toBe(true);
    expect(
      findTool("AssociateAccounts")?.inputSchema.safeParse({
        Arn: "123456789012",
        AccountIds: ["12345"],
      }).success
    ).toBe(false);
    expect(findTool("ListBillingGroups")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(
      findTool("CreatePricingRule")?.inputSchema.safeParse({ Name: "rule", Scope: "GLOBAL" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ BillingGroups: [{ Name: "family" }] }));
    const client = new BillingConductorClient({ fetch });

    const res = await callTool("ListBillingGroups", { BillingPeriod: "2024-01" }, client);

    const groups = (res as { BillingGroups?: Array<{ Name?: string }> }).BillingGroups;
    expect(groups?.[0]?.Name).toBe("family");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/list-billing-groups`);
    expect(call.method).toBe("POST");
  });

  test("handler forwards the client token header from the tool input", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: "arn" }));
    const client = new BillingConductorClient({ fetch });

    await callTool("CreatePricingRule", {
      Name: "rule",
      Scope: "GLOBAL",
      Type: "MARKUP",
      ClientToken: "token-1",
    }, client);

    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amzn-Client-Token")).toBe("token-1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ClientToken).toBeUndefined();
    expect(sent.Scope).toBe("GLOBAL");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BillingConductorClient({ fetch });

    await expect(callTool("AssociateAccounts", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
