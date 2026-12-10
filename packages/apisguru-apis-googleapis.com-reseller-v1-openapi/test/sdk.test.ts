import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  ResellerClient,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  customerSchema,
  subscriptionSchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const baseUrl = "https://reseller.example.test";

const customerFixture = {
  customerDomain: "example.com",
  customerId: "C0123456",
  customerType: "domain",
  kind: "reseller#customer",
  postalAddress: { contactName: "Ada Lovelace", countryCode: "US" },
};

const subscriptionFixture = {
  customerId: "C0123456",
  kind: "reseller#subscription",
  plan: { isCommitmentPlan: true, planName: "ANNUAL_MONTHLY_PAY" },
  seats: { licensedNumberOfSeats: 5, numberOfSeats: 10 },
  skuId: "1010020020",
  status: "ACTIVE",
  subscriptionId: "S0001",
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "POST /apps/reseller/v1/customers",
      "GET /apps/reseller/v1/customers/{customerId}",
      "PATCH /apps/reseller/v1/customers/{customerId}",
      "PUT /apps/reseller/v1/customers/{customerId}",
      "POST /apps/reseller/v1/customers/{customerId}/subscriptions",
      "DELETE /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}",
      "GET /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}",
      "POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/activate",
      "POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changePlan",
      "POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changeRenewalSettings",
      "POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changeSeats",
      "POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/startPaidService",
      "POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/suspend",
      "GET /apps/reseller/v1/subscriptions",
      "GET /apps/reseller/v1/resellernotify/getwatchdetails",
      "POST /apps/reseller/v1/resellernotify/register",
      "POST /apps/reseller/v1/resellernotify/unregister",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.startsWith("reseller.")).toBe(true);
    }
  });
});

describe("ResellerClient", () => {
  it("posts a new customer and returns the created resource", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(customerFixture));
    const client = createClient({ baseUrl, token: "ya29.token", fetch });

    const created = await client.insertCustomer(
      { customerDomain: "example.com", alternateEmail: "admin@other.com" },
      { customerAuthToken: "auth-token" },
    );

    expect(created.customerId).toBe("C0123456");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${baseUrl}/apps/reseller/v1/customers?customerAuthToken=auth-token`);
    expect(call?.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      customerDomain: "example.com",
      alternateEmail: "admin@other.com",
    });
  });

  it("encodes path parameters and forwards shared query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(customerFixture));
    const client = createClient({ baseUrl, fetch });

    await client.getCustomer("example.com", { alt: "json", prettyPrint: true });

    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${baseUrl}/apps/reseller/v1/customers/example.com?alt=json&prettyPrint=true`);
    expect(calls[0]?.body).toBeUndefined();
  });

  it("rejects path parameters containing traversal sequences", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(customerFixture));
    const client = createClient({ baseUrl, fetch });

    const error = await client.getCustomer("../admin").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("sends PATCH and PUT bodies to the customer resource", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(customerFixture));
    const client = createClient({ baseUrl, fetch });

    await client.patchCustomer("C0123456", { phoneNumber: "+15555550100" });
    await client.updateCustomer("C0123456", { customerType: "team" });

    expect(calls.map((c) => c.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.url).toBe(`${baseUrl}/apps/reseller/v1/customers/C0123456`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ customerType: "team" });
  });

  it("requires deletionType when deleting a subscription", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ baseUrl, fetch });

    await client.deleteSubscription("C0123456", "S0001", "cancel");

    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      `${baseUrl}/apps/reseller/v1/customers/C0123456/subscriptions/S0001?deletionType=cancel`,
    );
  });

  it("invokes subscription lifecycle operations on their own paths", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(subscriptionFixture));
    const client = createClient({ baseUrl, fetch });

    await client.getSubscription("C0123456", "S0001");
    await client.activateSubscription("C0123456", "S0001");
    await client.changeSubscriptionPlan("C0123456", "S0001", { planName: "ANNUAL_YEARLY_PAY" });
    await client.changeSubscriptionRenewalSettings("C0123456", "S0001", { renewalType: "RENEW_CURRENT_USERS" });
    await client.changeSubscriptionSeats("C0123456", "S0001", { numberOfSeats: 12 });
    await client.startPaidService("C0123456", "S0001");
    await client.suspendSubscription("C0123456", "S0001");

    expect(calls.map((c) => c.method)).toEqual(["GET", "POST", "POST", "POST", "POST", "POST", "POST"]);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001",
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001/activate",
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001/changePlan",
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001/changeRenewalSettings",
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001/changeSeats",
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001/startPaidService",
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001/suspend",
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ planName: "ANNUAL_YEARLY_PAY" });
    expect(JSON.parse(calls[4]?.body ?? "{}")).toEqual({ numberOfSeats: 12 });
  });

  it("lists subscriptions with paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ subscriptions: [subscriptionFixture] }));
    const client = createClient({ baseUrl, fetch });

    const page = await client.listSubscriptions({ maxResults: 20, pageToken: "tok" });

    expect(page.subscriptions).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${baseUrl}/apps/reseller/v1/subscriptions?maxResults=20&pageToken=tok`);
  });

  it("calls the resellernotify operations", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? jsonResponse({ serviceAccountEmailAddresses: ["sa@example.com"], topicName: "topic" })
        : jsonResponse({ topicName: "topic" }),
    );
    const client = createClient({ baseUrl, fetch });

    const watch = await client.getWatchDetails();
    const registered = await client.registerResellerNotify({ serviceAccountEmailAddress: "sa@example.com" });
    const unregistered = await client.unregisterResellerNotify();

    expect(watch.topicName).toBe("topic");
    expect(registered.topicName).toBe("topic");
    expect(unregistered.topicName).toBe("topic");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /apps/reseller/v1/resellernotify/getwatchdetails",
      "POST /apps/reseller/v1/resellernotify/register",
      "POST /apps/reseller/v1/resellernotify/unregister",
    ]);
    expect(calls[1]?.url).toContain("serviceAccountEmailAddress=sa%40example.com");
  });

  it("awaits an async token provider for each request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse(subscriptionFixture));
    const client = new ResellerClient({
      baseUrl,
      token: async () => {
        issued += 1;
        return `token-${issued}`;
      },
      fetch,
    });

    await client.getSubscription("C0123456", "S0001");
    await client.getSubscription("C0123456", "S0001");

    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response(JSON.stringify({ error: { message: "unavailable" } }), { status: 503 }) : jsonResponse(subscriptionFixture),
    );
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });

    const subscription = await client.getSubscription("C0123456", "S0001");

    expect(subscription.subscriptionId).toBe("S0001");
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ subscriptions: [] }),
    );
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });

    const page = await client.listSubscriptions();

    expect(page.subscriptions).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 403, message: "forbidden" } }), { status: 403 }),
    );
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });

    const error = await client.getCustomer("C0123456").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe("forbidden");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl,
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.getWatchDetails().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://reseller.example.test" });

    const error = await client.getWatchDetails().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects CRLF injection in header values", async () => {
    const { calls, fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });

    const error = await client.getWatchDetails().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(subscriptionFixture));
    const client = createClient({ baseUrl, fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("reseller_subscriptions_get", {
      customerId: "C0123456",
      subscriptionId: "S0001",
      prettyPrint: true,
    });

    expect(result).toEqual(subscriptionFixture);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      `${baseUrl}/apps/reseller/v1/customers/C0123456/subscriptions/S0001?prettyPrint=true`,
    );
  });

  it("passes a changePlan body through the tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(subscriptionFixture));
    const client = createClient({ baseUrl, fetch });

    await callTool(client, "reseller_subscriptions_change_plan", {
      customerId: "C0123456",
      subscriptionId: "S0001",
      body: { planName: "FLEXIBLE", seats: { maximumNumberOfSeats: 25 } },
    });

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/apps/reseller/v1/customers/C0123456/subscriptions/S0001/changePlan",
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      planName: "FLEXIBLE",
      seats: { maximumNumberOfSeats: 25 },
    });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch });

    const error = await callTool(client, "reseller_subscriptions_list", { maxResults: 5000 }).catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects a delete call without a deletionType", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch });

    const error = await callTool(client, "reseller_subscriptions_delete", {
      customerId: "C0123456",
      subscriptionId: "S0001",
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("exposes strict schemas for the Reseller resources", () => {
    expect(customerSchema.safeParse({ customerDomain: "example.com" }).success).toBe(true);
    expect(customerSchema.safeParse({ customerType: "not-a-type" }).success).toBe(false);
    expect(customerSchema.safeParse({ unknownField: 1 }).success).toBe(false);
    expect(subscriptionSchema.safeParse({ seats: { numberOfSeats: 3 } }).success).toBe(true);
    expect(subscriptionSchema.safeParse({ seats: { numberOfSeats: "three" } }).success).toBe(false);
  });
});
