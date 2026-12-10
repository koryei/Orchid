import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PlanAcquisition,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const TARGET_SUBSCRIPTION_ID = "8158498d-27b1-4ccf-9aa1-de0f925731e6";
const ACQUISITION_ID = "718c7f7c-4868-479a-98ce-5caaa8f158c8";
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions.Admin/subscriptions/${TARGET_SUBSCRIPTION_ID}/acquiredPlans`;

const PLAN: PlanAcquisition = {
  acquisitionId: ACQUISITION_ID,
  acquisitionTime: "2018-02-17T05:50:51.48Z",
  id: `/subscriptions/${TARGET_SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions/subscriptions/${TARGET_SUBSCRIPTION_ID}/acquiredPlans/${ACQUISITION_ID}`,
  planId: `/subscriptions/${TARGET_SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions/plans/balaplan`,
  provisioningState: "Succeeded",
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "AcquiredPlans_List",
      "AcquiredPlans_Delete",
      "AcquiredPlans_Get",
      "AcquiredPlans_Create",
    ]);
  });
});

describe("OrchidClient", () => {
  test("acquiredPlansList expands path params and the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PLAN], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.acquiredPlansList({
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
    });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("acquiredPlansGet sends the bearer token and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = createClient({ fetch, accessToken: "token-value" });
    const plan = await client.acquiredPlansGet({
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
      planAcquisitionId: ACQUISITION_ID,
      apiVersion: "2015-11-01-preview",
    });
    expect(plan.acquisitionId).toBe(ACQUISITION_ID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/${ACQUISITION_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("acquiredPlansCreate PUTs the JSON body and decodes the created plan", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.acquiredPlansCreate({
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
      planAcquisitionId: ACQUISITION_ID,
      body: { planId: PLAN.planId },
    });
    expect(created.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ planId: PLAN.planId });
  });

  test("acquiredPlansDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.acquiredPlansDelete({
        subscriptionId: SUBSCRIPTION_ID,
        targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
        planAcquisitionId: ACQUISITION_ID,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const plan = await client.acquiredPlansGet({
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
      planAcquisitionId: ACQUISITION_ID,
    });
    expect(plan.acquisitionId).toBe(ACQUISITION_ID);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .acquiredPlansList({ subscriptionId: SUBSCRIPTION_ID, targetSubscriptionId: TARGET_SUBSCRIPTION_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.acquiredPlansGet({
        subscriptionId: SUBSCRIPTION_ID,
        targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
        planAcquisitionId: ACQUISITION_ID,
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.acquiredPlansList({ subscriptionId: SUBSCRIPTION_ID, targetSubscriptionId: TARGET_SUBSCRIPTION_ID })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal attempts in path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.acquiredPlansGet({
        subscriptionId: SUBSCRIPTION_ID,
        targetSubscriptionId: "../other",
        planAcquisitionId: ACQUISITION_ID,
      })
    ).rejects.toThrow("Invalid path parameter targetSubscriptionId");
    await expect(
      client.acquiredPlansList({ subscriptionId: "", targetSubscriptionId: TARGET_SUBSCRIPTION_ID })
    ).rejects.toThrow("Invalid path parameter subscriptionId");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/acquiredPlans")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(
      client.acquiredPlansList({ subscriptionId: SUBSCRIPTION_ID, targetSubscriptionId: TARGET_SUBSCRIPTION_ID })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.acquiredPlansList({
        subscriptionId: SUBSCRIPTION_ID,
        targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("acquired_plans_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [PLAN] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "acquired_plans_list");
    if (!tool) {
      throw new Error("acquired_plans_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [PLAN] });
  });

  test("acquired_plans_delete handler reports a no-content result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("acquired_plans_delete", {
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
      planAcquisitionId: ACQUISITION_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("acquired_plans_create handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("acquired_plans_create", {
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
      planAcquisitionId: ACQUISITION_ID,
      body: { provisioningState: "Broken" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("acquired_plans_create", {
      subscriptionId: SUBSCRIPTION_ID,
      targetSubscriptionId: TARGET_SUBSCRIPTION_ID,
      planAcquisitionId: ACQUISITION_ID,
      body: { planId: PLAN.planId },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
