import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LicenseManagerUserSubscriptionsApiError,
  LicenseManagerUserSubscriptionsClient,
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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://license-manager-user-subscriptions.us-east-1.amazonaws.com";
const IDENTITY_PROVIDER = { ActiveDirectoryIdentityProvider: { DirectoryId: "d-90670a8d36" } };
const INSTANCE_ID = "i-0123456789abcdef0";
const SUMMARY = {
  IdentityProvider: IDENTITY_PROVIDER,
  InstanceId: INSTANCE_ID,
  Status: "Active",
  Username: "alice",
};

describe("LicenseManagerUserSubscriptionsClient", () => {
  test("defaults to the us-east-1 regional endpoint and honours baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/instance/ListInstances")).toBe(`${BASE}/instance/ListInstances`);
    expect(
      new LicenseManagerUserSubscriptionsClient({
        baseUrl: "https://license-manager-user-subscriptions.eu-west-1.amazonaws.com/",
      }).buildUrl("/user/AssociateUser")
    ).toBe("https://license-manager-user-subscriptions.eu-west-1.amazonaws.com/user/AssociateUser");
    expect(
      new LicenseManagerUserSubscriptionsClient({ region: "ap-south-1" }).buildUrl(
        "/identity-provider/ListIdentityProviders"
      )
    ).toBe(
      "https://license-manager-user-subscriptions.ap-south-1.amazonaws.com/identity-provider/ListIdentityProviders"
    );
  });

  test("associateUser POSTs JSON to /user/AssociateUser and returns the summary", async () => {
    const { fetch, calls } = mockFetch(() => json({ InstanceUserSummary: SUMMARY }));
    const client = new LicenseManagerUserSubscriptionsClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 sig" },
    });

    const res = await client.associateUser({
      IdentityProvider: IDENTITY_PROVIDER,
      InstanceId: INSTANCE_ID,
      Username: "alice",
    });

    expect(res.InstanceUserSummary.Status).toBe("Active");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/user/AssociateUser`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.InstanceId).toBe(INSTANCE_ID);
    expect(sent.Username).toBe("alice");
  });

  test("disassociateUser targets /user/DisassociateUser", async () => {
    const { fetch, calls } = mockFetch(() => json({ InstanceUserSummary: SUMMARY }));
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    const res = await client.disassociateUser({
      IdentityProvider: IDENTITY_PROVIDER,
      InstanceId: INSTANCE_ID,
      Username: "alice",
      Domain: "example.com",
    });

    expect(res.InstanceUserSummary.Username).toBe("alice");
    expect(callAt(calls, 0).url).toBe(`${BASE}/user/DisassociateUser`);
  });

  test("listIdentityProviders appends query parameters and returns the page", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        IdentityProviderSummaries: [
          {
            IdentityProvider: IDENTITY_PROVIDER,
            Product: "Office",
            Settings: { SecurityGroupId: "sg-0123456789abcdef0", Subnets: ["subnet-0123456789abcdef0"] },
            Status: "Active",
          },
        ],
        NextToken: "t2",
      })
    );
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    const res = await client.listIdentityProviders({ MaxResults: 5, NextToken: "t1" });

    expect(res.IdentityProviderSummaries[0]?.Product).toBe("Office");
    expect(res.NextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/identity-provider/ListIdentityProviders?MaxResults=5&NextToken=t1`
    );
  });

  test("listInstances sends filters in the body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        InstanceSummaries: [
          {
            InstanceId: INSTANCE_ID,
            Products: ["Office"],
            Status: "Active",
          },
        ],
      })
    );
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    const res = await client.listInstances({
      Filters: [{ Attribute: "Status", Operation: "eq", Value: "Active" }],
    });

    expect(res.InstanceSummaries?.[0]?.InstanceId).toBe(INSTANCE_ID);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(Array.isArray(sent.Filters)).toBe(true);
    expect(callAt(calls, 0).url).toBe(`${BASE}/instance/ListInstances`);
  });

  test("listProductSubscriptions and listUserAssociations hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ProductUserSummaries: [], InstanceUserSummaries: [], NextToken: "n" })
    );
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    await client.listProductSubscriptions({
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
    });
    await client.listUserAssociations({
      IdentityProvider: IDENTITY_PROVIDER,
      InstanceId: INSTANCE_ID,
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/user/ListProductSubscriptions`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/user/ListUserAssociations`);
  });

  test("registerIdentityProvider round-trips the identity provider summary", async () => {
    const summary = {
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
      Settings: { SecurityGroupId: "sg-0123456789abcdef0", Subnets: ["subnet-0123456789abcdef0"] },
      Status: "Active",
    };
    const { fetch, calls } = mockFetch(() => json({ IdentityProviderSummary: summary }));
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    const res = await client.registerIdentityProvider({
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
      Settings: summary.Settings,
    });

    expect(res.IdentityProviderSummary.Status).toBe("Active");
    expect(callAt(calls, 0).url).toBe(`${BASE}/identity-provider/RegisterIdentityProvider`);
  });

  test("startProductSubscription and stopProductSubscription return product summaries", async () => {
    const productSummary = {
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
      Status: "Subscribed",
      Username: "alice",
    };
    const { fetch, calls } = mockFetch(() => json({ ProductUserSummary: productSummary }));
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    const started = await client.startProductSubscription({
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
      Username: "alice",
    });
    const stopped = await client.stopProductSubscription({
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
      Username: "alice",
    });

    expect(started.ProductUserSummary.Status).toBe("Subscribed");
    expect(stopped.ProductUserSummary.Username).toBe("alice");
    expect(callAt(calls, 0).url).toBe(`${BASE}/user/StartProductSubscription`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/user/StopProductSubscription`);
  });

  test("deregisterIdentityProvider and updateIdentityProviderSettings use their paths", async () => {
    const summary = {
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
      Settings: { SecurityGroupId: "sg-0123456789abcdef0", Subnets: ["subnet-0123456789abcdef0"] },
      Status: "Active",
    };
    const { fetch, calls } = mockFetch(() => json({ IdentityProviderSummary: summary }));
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    await client.deregisterIdentityProvider({
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
    });
    await client.updateIdentityProviderSettings({
      IdentityProvider: IDENTITY_PROVIDER,
      Product: "Office",
      UpdateSettings: {
        AddSubnets: ["subnet-0123456789abcdef0"],
        RemoveSubnets: ["subnet-0fedcba9876543210"],
      },
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/identity-provider/DeregisterIdentityProvider`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/identity-provider/UpdateIdentityProviderSettings`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ InstanceUserSummary: SUMMARY });
    });
    const client = new LicenseManagerUserSubscriptionsClient({ fetch, maxRetries: 2 });

    const res = await client.associateUser({
      IdentityProvider: IDENTITY_PROVIDER,
      InstanceId: INSTANCE_ID,
      Username: "alice",
    });

    expect(res.InstanceUserSummary.InstanceId).toBe(INSTANCE_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws the API error with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    let caught: unknown;
    try {
      await client.listInstances();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LicenseManagerUserSubscriptionsApiError);
    const apiError = caught as LicenseManagerUserSubscriptionsApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.operationId).toBe("ListInstances");
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new LicenseManagerUserSubscriptionsClient({ fetch, maxRetries: 1 });

    await expect(
      client.associateUser({
        IdentityProvider: IDENTITY_PROVIDER,
        InstanceId: INSTANCE_ID,
        Username: "alice",
      })
    ).rejects.toBeInstanceOf(LicenseManagerUserSubscriptionsApiError);
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LicenseManagerUserSubscriptionsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.listInstances()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/user/AssociateUser")).toBe(`${BASE}/user/AssociateUser`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
      expect(url.search).toBe("");
    }
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/instance/ListInstances", { a: undefined })).toBe("/instance/ListInstances");
    expect(appendQuery("/instance/ListInstances", { a: "1" })).toBe("/instance/ListInstances?a=1");
    expect(appendQuery("/p?x=0", { a: "1" })).toBe("/p?x=0&a=1");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 11 unique POST operations matching the OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(11);
    expect([...keys].sort()).toEqual([
      "POST /identity-provider/DeregisterIdentityProvider",
      "POST /identity-provider/ListIdentityProviders",
      "POST /identity-provider/RegisterIdentityProvider",
      "POST /identity-provider/UpdateIdentityProviderSettings",
      "POST /instance/ListInstances",
      "POST /user/AssociateUser",
      "POST /user/DisassociateUser",
      "POST /user/ListProductSubscriptions",
      "POST /user/ListUserAssociations",
      "POST /user/StartProductSubscription",
      "POST /user/StopProductSubscription",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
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
    expect(findTool("AssociateUser")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("AssociateUser")?.inputSchema.safeParse({
        IdentityProvider: IDENTITY_PROVIDER,
        InstanceId: INSTANCE_ID,
        Username: "alice",
      }).success
    ).toBe(true);
    expect(
      findTool("RegisterIdentityProvider")?.inputSchema.safeParse({
        IdentityProvider: IDENTITY_PROVIDER,
        Product: "Office",
        Settings: { SecurityGroupId: "not-a-group", Subnets: [] },
      }).success
    ).toBe(false);
    expect(
      findTool("ListIdentityProviders")?.inputSchema.safeParse({ MaxResults: 0 }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ InstanceSummaries: [{ InstanceId: INSTANCE_ID, Products: [], Status: "Active" }] })
    );
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    const res = await callTool("ListInstances", {}, client);

    const summaries = (res as { InstanceSummaries?: Array<{ InstanceId?: string }> })
      .InstanceSummaries;
    expect(summaries?.[0]?.InstanceId).toBe(INSTANCE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/instance/ListInstances`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LicenseManagerUserSubscriptionsClient({ fetch });

    await expect(
      callTool("StartProductSubscription", { IdentityProvider: IDENTITY_PROVIDER }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
