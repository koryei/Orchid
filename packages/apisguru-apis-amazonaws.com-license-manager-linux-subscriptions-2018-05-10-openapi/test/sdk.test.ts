import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LinuxSubscriptionsApiError,
  LinuxSubscriptionsClient,
  SDK_ENDPOINTS,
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

const BASE = "https://license-manager-linux-subscriptions.us-east-1.amazonaws.com";

describe("LinuxSubscriptionsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/subscription/GetServiceSettings")).toBe(
      `${BASE}/subscription/GetServiceSettings`
    );
    expect(new LinuxSubscriptionsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://license-manager-linux-subscriptions.eu-west-1.amazonaws.com/"
    );
  });

  test("getServiceSettings POSTs JSON and returns the parsed settings", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        HomeRegions: ["us-east-1"],
        LinuxSubscriptionsDiscovery: "Enabled",
        Status: "Successful",
      })
    );
    const client = new LinuxSubscriptionsClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.getServiceSettings({ MaxResults: 10 });

    expect(res.LinuxSubscriptionsDiscovery).toBe("Enabled");
    expect(res.HomeRegions).toEqual(["us-east-1"]);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/subscription/GetServiceSettings?MaxResults=10`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("listLinuxSubscriptionInstances forwards filters and returns instances", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Instances: [{ InstanceID: "i-123", Region: "us-east-1", SubscriptionName: "RHEL" }],
        NextToken: "t2",
      })
    );
    const client = new LinuxSubscriptionsClient({ fetch });

    const res = await client.listLinuxSubscriptionInstances({
      Filters: [{ Name: "Region", Operator: "Equal", Values: ["us-east-1"] }],
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    expect(res.Instances?.[0]?.InstanceID).toBe("i-123");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/subscription/ListLinuxSubscriptionInstances?MaxResults=5&NextToken=t1`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Filters).toEqual([{ Name: "Region", Operator: "Equal", Values: ["us-east-1"] }]);
  });

  test("listLinuxSubscriptions returns discovered subscriptions", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Subscriptions: [{ Name: "RHEL", InstanceCount: 3, Type: "Red Hat Enterprise Linux" }] })
    );
    const client = new LinuxSubscriptionsClient({ fetch });

    const res = await client.listLinuxSubscriptions({});

    expect(res.Subscriptions?.[0]?.InstanceCount).toBe(3);
    expect(callAt(calls, 0).url).toBe(`${BASE}/subscription/ListLinuxSubscriptions`);
  });

  test("updateServiceSettings sends the discovery configuration", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: "InProgress" }));
    const client = new LinuxSubscriptionsClient({ fetch });

    const res = await client.updateServiceSettings({
      AllowUpdate: true,
      LinuxSubscriptionsDiscovery: "Enabled",
      LinuxSubscriptionsDiscoverySettings: {
        OrganizationIntegration: "Enabled",
        SourceRegions: ["us-east-1", "eu-west-1"],
      },
    });

    expect(res.Status).toBe("InProgress");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/subscription/UpdateServiceSettings`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.LinuxSubscriptionsDiscovery).toBe("Enabled");
    expect(sent.AllowUpdate).toBe(true);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ NextToken: "after-retry" });
    });
    const client = new LinuxSubscriptionsClient({ fetch, maxRetries: 2 });

    const res = await client.listLinuxSubscriptions({});

    expect(res.NextToken).toBe("after-retry");
    expect(calls).toHaveLength(2);
  });

  test("throws LinuxSubscriptionsApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad input" }, 400)
    );
    const client = new LinuxSubscriptionsClient({ fetch });

    let caught: unknown;
    try {
      await client.updateServiceSettings({
        LinuxSubscriptionsDiscovery: "Disabled",
        LinuxSubscriptionsDiscoverySettings: {
          OrganizationIntegration: "Disabled",
          SourceRegions: ["us-east-1"],
        },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LinuxSubscriptionsApiError);
    const apiError = caught as LinuxSubscriptionsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new LinuxSubscriptionsClient({ fetch, maxRetries: 1 });

    await expect(client.getServiceSettings({})).rejects.toBeInstanceOf(
      LinuxSubscriptionsApiError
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
    const client = new LinuxSubscriptionsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listLinuxSubscriptions({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/subscription/ListLinuxSubscriptions")).toBe(
      `${BASE}/subscription/ListLinuxSubscriptions`
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/subscription/ListLinuxSubscriptions", { a: undefined })).toBe(
      "/subscription/ListLinuxSubscriptions"
    );
    expect(appendQuery("/subscription/ListLinuxSubscriptions", { a: "1" })).toBe(
      "/subscription/ListLinuxSubscriptions?a=1"
    );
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
  test("declares 4 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(4);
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
    expect(findTool("UpdateServiceSettings")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("UpdateServiceSettings")?.inputSchema.safeParse({
        LinuxSubscriptionsDiscovery: "Enabled",
        LinuxSubscriptionsDiscoverySettings: {
          OrganizationIntegration: "Enabled",
          SourceRegions: ["us-east-1"],
        },
      }).success
    ).toBe(true);
    expect(
      findTool("ListLinuxSubscriptions")?.inputSchema.safeParse({
        Filters: [{ Name: "Subscription", Operator: "Equal", Values: ["RHEL"] }],
      }).success
    ).toBe(true);
    expect(
      findTool("ListLinuxSubscriptions")?.inputSchema.safeParse({
        Filters: [{ Name: "Subscription", Operator: "Equal", Values: [] }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Subscriptions: [{ Name: "Ubuntu Pro", InstanceCount: 2 }] })
    );
    const client = new LinuxSubscriptionsClient({ fetch });

    const res = await callTool("ListLinuxSubscriptions", { MaxResults: 5 }, client);

    const subs = (res as { Subscriptions?: Array<{ Name?: string }> }).Subscriptions;
    expect(subs?.[0]?.Name).toBe("Ubuntu Pro");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/subscription/ListLinuxSubscriptions?MaxResults=5`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LinuxSubscriptionsClient({ fetch });

    await expect(callTool("UpdateServiceSettings", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
