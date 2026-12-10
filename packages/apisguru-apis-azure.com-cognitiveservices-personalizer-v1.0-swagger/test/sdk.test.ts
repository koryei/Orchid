import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Evaluation,
  type FetchLike,
  type PolicyContract,
  type RankResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const POLICY: PolicyContract = {
  name: "myPersonalizer",
  arguments: "--cb_explore_adf --epsilon 0.2 --dsjson --cb_type ips -l 0.5",
};

const RANK_RESPONSE: RankResponse = {
  eventId: "75269AD0-BFEE-4598-8196-C57383D38E10",
  ranking: [
    { id: "EntertainmentArticle", probability: 0.8 },
    { id: "SportsArticle", probability: 0 },
    { id: "NewsArticle", probability: 0.2 },
  ],
  rewardActionId: "EntertainmentArticle",
};

const EVALUATION: Evaluation = {
  id: "b58c6d92-b727-48c1-9487-4be2782c9e0a",
  name: "myFirstEvaluation",
  status: "pending",
  startTime: "2018-12-19T00:00:00Z",
  endTime: "2019-01-19T00:00:00Z",
  featureImportance: [],
  policyResults: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "DELETE /configurations/policy",
      "GET /configurations/policy",
      "PUT /configurations/policy",
      "GET /configurations/service",
      "PUT /configurations/service",
      "GET /evaluations",
      "POST /evaluations",
      "DELETE /evaluations/{evaluationId}",
      "GET /evaluations/{evaluationId}",
      "POST /events/{eventId}/activate",
      "POST /events/{eventId}/reward",
      "DELETE /logs",
      "GET /logs/properties",
      "DELETE /model",
      "GET /model",
      "GET /model/properties",
      "POST /rank",
    ]);
    expect(keys).toHaveLength(17);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPolicy sends the subscription key and targets the v1.0 base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, subscriptionKey: "secret-key" });
    const result = await client.getPolicy();
    expect(result).toEqual(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/personalizer/v1.0/configurations/policy");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
  });

  test("resetPolicy uses DELETE and updatePolicy sends a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    await client.resetPolicy();
    await client.updatePolicy(POLICY);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(POLICY);
  });

  test("getServiceConfiguration and updateServiceConfiguration round-trip", async () => {
    const configuration = {
      rewardWaitTime: "PT10M",
      defaultReward: 0,
      rewardAggregation: "earliest",
      explorationPercentage: 0.2,
      modelExportFrequency: "PT5M",
      logRetentionDays: 7,
      logMirrorEnabled: false,
    };
    const { fetch, calls } = mockFetch(() => json(configuration));
    const client = new OrchidClient({ fetch });
    await expect(client.getServiceConfiguration()).resolves.toEqual(configuration);
    await expect(client.updateServiceConfiguration(configuration)).resolves.toEqual(configuration);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/personalizer/v1.0/configurations/service"
    );
  });

  test("evaluation operations cover list, create, get and delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json([EVALUATION]);
      if (call === 2) return json(EVALUATION, 201);
      if (call === 3) return json(EVALUATION);
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    const contract = {
      name: "myFirstEvaluation",
      startTime: "2018-12-19T00:00:00Z",
      endTime: "2019-01-19T00:00:00Z",
      policies: [POLICY],
    };
    await expect(client.listEvaluations()).resolves.toEqual([EVALUATION]);
    await expect(client.createEvaluation(contract)).resolves.toEqual(EVALUATION);
    await expect(client.getEvaluation("id with space")).resolves.toEqual(EVALUATION);
    await expect(client.deleteEvaluation("eval-1")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "GET", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/personalizer/v1.0/evaluations/id%20with%20space"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(contract);
  });

  test("activateEvent and rewardEvent post to the event sub-resources", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.activateEvent("evt-1")).resolves.toBeUndefined();
    await expect(client.rewardEvent("evt-1", { value: 0.75 })).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/personalizer/v1.0/events/evt-1/activate"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/personalizer/v1.0/events/evt-1/reward"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ value: 0.75 });
  });

  test("log and model operations handle deletions, properties and binary downloads", async () => {
    const modelBytes = new Uint8Array([1, 2, 3, 4]);
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/model/properties")) {
        return json({ creationTime: "2019-01-18T16:00:00-08:00" });
      }
      if (url.pathname.endsWith("/model")) {
        return new Response(modelBytes, {
          status: 200,
          headers: { "Content-Type": "application/octet-stream" },
        });
      }
      if (url.pathname.endsWith("/logs/properties")) {
        return json({ dateRange: { from: "2019-01-18T16:00:00-08:00" } });
      }
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    await expect(client.deleteLogs()).resolves.toBeUndefined();
    await expect(client.getLogProperties()).resolves.toEqual({
      dateRange: { from: "2019-01-18T16:00:00-08:00" },
    });
    const model = await client.getModel();
    expect(new Uint8Array(model)).toEqual(modelBytes);
    await expect(client.getModelProperties()).resolves.toEqual({
      creationTime: "2019-01-18T16:00:00-08:00",
    });
    await expect(client.resetModel()).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "GET", "GET", "GET", "DELETE"]);
  });

  test("rank posts the request and returns the ranking", async () => {
    const { fetch, calls } = mockFetch(() => json(RANK_RESPONSE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.rank({
      actions: [{ id: "EntertainmentArticle", features: [{ topic: "entertainment" }] }],
      contextFeatures: [{ time: "morning" }],
      deferActivation: true,
    });
    expect(result).toEqual(RANK_RESPONSE);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/personalizer/v1.0/rank");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ deferActivation: true });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "BadRequest", message: "slow down" } }, 429, {
            "Retry-After": "0",
          })
        : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPolicy()).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getModelProperties().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ResourceNotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listEvaluations()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPolicy()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test", fetch });
    expect(() => insecure.buildUrl("/rank")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch });
    await expect(client.activateEvent("")).rejects.toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/a/../../admin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("//evil.test/admin")).toThrow("Absolute URLs are not allowed");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.getPolicy()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.rank({ actions: [] }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(keys).toContain("POST /rank");
    expect(keys).toContain("PUT /configurations/policy");
    expect(keys).toContain("POST /events/{eventId}/reward");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_get");
    if (!tool) {
      throw new Error("policy_get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY));
  });

  test("rank validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("rank", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("rank", { actions: [{ id: "a1", features: [] }] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("events_reward and evaluations_get handlers reach the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/events/") ? new Response(null, { status: 204 }) : json(EVALUATION)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const reward = await server.callTool("events_reward", { eventId: "evt-9", value: 0.5 });
    expect(reward.isError).toBeUndefined();
    expect(reward.content[0]?.text).toBe("null");
    const evaluation = await server.callTool("evaluations_get", { evaluationId: "eval-9" });
    expect(evaluation.isError).toBeUndefined();
    expect(JSON.parse(evaluation.content[0]?.text ?? "{}")).toEqual(EVALUATION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/personalizer/v1.0/events/evt-9/reward"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/personalizer/v1.0/evaluations/eval-9"
    );
  });

  test("model_get serialises the binary payload, unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([104, 105]), { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("model_get", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      byteLength: 2,
      base64: "aGk=",
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
