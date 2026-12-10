import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PoliciesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const samplePolicy = {
  id: "pa_test_001",
  name: "TestAlarmBerenice",
  description: "TesteMarcosPromotionsAlert",
  statements: [
    {
      actions: [
        {
          id: "SendSlackMessage",
          metadata: { alertDescription: "Avoid selling products from Berenice", channel: "C01NJFF35R6" },
        },
      ],
      condition: {
        operation: "and",
        conditions: [
          { conditions: [], key: "brandId", operation: "stringEquals", values: ["2000001"] },
          {
            conditions: [],
            key: "discountPercentage",
            operation: "numericGreaterThan",
            values: ["70.00"],
          },
        ],
      },
      effect: "Allow",
      resource: "vrn:vtex.promotions-alert:aws-us-east-1:kamila:master:/_v/promotions_alert",
    },
  ],
};

const saveBody = {
  name: "TestAlarmBerenice",
  description: "TesteMarcosPromotionsAlert",
  statements: [{ effect: "Allow", resource: "vrn:vtex.promotions-alert:::/_v/promotions_alert" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /api/policy-engine/evaluate",
      "GET /api/policy-engine/policies",
      "DELETE /api/policy-engine/policies/{id}",
      "GET /api/policy-engine/policies/{id}",
      "POST /api/policy-engine/policies/{id}",
      "PUT /api/policy-engine/policies/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PoliciesClient", () => {
  test("listPolicies hits the policies path and sends credentials", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePolicy]));
    const client = new PoliciesClient({ fetch, appKey: "key", appToken: "token" });
    const policies = await client.listPolicies();
    expect(policies[0]?.id).toBe("pa_test_001");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vtex.local/api/policy-engine/policies");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("getPolicy addresses the id path and rejects unsafe ids", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePolicy]));
    const client = new PoliciesClient({ fetch });
    const result = await client.getPolicy("pa_test_001");
    expect(result).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/policy-engine/policies/pa_test_001");
    await expect(client.getPolicy("../../secret")).rejects.toThrow("Invalid policy id");
    await expect(client.getPolicy("bad id")).rejects.toThrow("Invalid policy id");
    expect(() => client.buildUrl("/api/policy-engine/policies/{id}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("createPolicy posts the payload as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePolicy]));
    const client = createClient({ fetch });
    const created = await client.createPolicy("pa_test_001", saveBody);
    expect(created[0]?.name).toBe("TestAlarmBerenice");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(saveBody);
    await expect(
      client.createPolicy("pa_test_001", { ...saveBody, statements: [] })
    ).rejects.toThrow("at least one statement");
    await expect(client.createPolicy("pa_test_001", { ...saveBody, name: " " })).rejects.toThrow(
      "name must not be empty"
    );
  });

  test("updatePolicy uses PUT and deletePolicy resolves to undefined", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json([samplePolicy]) : new Response("", { status: 200 })
    );
    const client = new PoliciesClient({ fetch });
    const updated = await client.updatePolicy("pa_test_001", saveBody);
    expect(updated).toHaveLength(1);
    await expect(client.deletePolicy("pa_test_001")).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "PUT /api/policy-engine/policies/pa_test_001",
      "DELETE /api/policy-engine/policies/pa_test_001",
    ]);
  });

  test("evaluatePolicies posts resource and context", async () => {
    const actions = [{ id: "SendSlackMessage", metadata: { channel: "C01NJFF35R6" } }];
    const { fetch, calls } = mockFetch(() => json(actions));
    const client = new PoliciesClient({ fetch });
    const result = await client.evaluatePolicies({
      resource: "vrn:vtex.promotions-alert:aws-us-east-1:kamila:master:/_v/promotions_alert",
      context: { brandId: "2000001", discountPercentage: "91.00" },
    });
    expect(result[0]?.id).toBe("SendSlackMessage");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/policy-engine/evaluate");
    expect(JSON.parse(calls[0]?.body ?? "{}").context.brandId).toBe("2000001");
    await expect(
      client.evaluatePolicies({ resource: " ", context: {} })
    ).rejects.toThrow("resource must not be empty");
  });

  test("builds the account template URL and normalizes the base path", () => {
    const templated = new PoliciesClient({
      accountName: "mystore",
      environment: "vtexcommercestable",
    });
    expect(templated.baseUrl).toBe("https://mystore.vtexcommercestable.com.br");
    const client = new PoliciesClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/api/policy-engine/policies").toString()).toBe(
      "https://example.test/api/api/policy-engine/policies"
    );
    expect(() => new PoliciesClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new PoliciesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicies()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new PoliciesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new PoliciesClient({ fetch, maxRetries: 3 });
    await expect(client.getPolicy("pa_test_001")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PoliciesClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicies()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers, aborts via signal and blocks CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new PoliciesClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listPolicies({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
    const injected = new PoliciesClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listPolicies()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_policy handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([samplePolicy]));
    const tools = createMcpTools(new PoliciesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_policy");
    if (!tool) {
      throw new Error("get_policy tool missing");
    }
    const result = await tool.handler({ id: "pa_test_001" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")[0].id).toBe("pa_test_001");
  });

  test("evaluate_policies validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new PoliciesClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("evaluate_policies", { resource: "vrn:x" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("evaluate_policies", {
      resource: "vrn:x",
      context: { brandId: "1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_policy and delete_policy handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "POST" ? json([samplePolicy]) : json({ ok: true })
    );
    const server = createMcpServer(new PoliciesClient({ fetch }));
    const created = await server.callTool("create_policy", { id: "pa_test_001", body: saveBody });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "[]")[0].name).toBe("TestAlarmBerenice");
    const deleted = await server.callTool("delete_policy", { id: "pa_test_001" });
    expect(deleted.content[0]?.text).toBe("{\"deleted\":\"pa_test_001\"}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
    const invalid = await server.callTool("create_policy", {
      id: "pa_test_001",
      body: { ...saveBody, statements: [] },
    });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error and listTools covers all endpoints", async () => {
    const server = createMcpServer(new PoliciesClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-vtex.local-policies-system-api-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
