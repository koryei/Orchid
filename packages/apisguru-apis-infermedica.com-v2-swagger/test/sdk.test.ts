import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain("POST /diagnosis");
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain("GET /concepts/{id}");
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAllSymptoms hits /symptoms with age query params and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "s_1", name: "Cough", sex_filter: "both" }]));
    const client = new OrchidClient({ fetch, appId: "app-id", appKey: "app-key" });
    const symptoms = await client.getAllSymptoms({ ageValue: 34, ageUnit: "year", enableTriage5: true });
    expect(symptoms).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.infermedica.com");
    expect(url.pathname).toBe("/v2/symptoms");
    expect(url.searchParams.get("age.value")).toBe("34");
    expect(url.searchParams.get("age.unit")).toBe("year");
    expect(url.searchParams.get("enable_triage_5")).toBe("true");
    expect(calls[0]?.headers.get("App-Id")).toBe("app-id");
    expect(calls[0]?.headers.get("App-Key")).toBe("app-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSymptom interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "s_1", name: "Cough", question: "Do you cough?", sex_filter: "both" }));
    const client = createClient({ fetch });
    await client.getSymptom("s_1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/symptoms/s_1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getSymptom rejects unsafe path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/symptoms/{id}", { id: "../../admin" })).toThrow("Unsafe path parameter");
  });

  test("computeDiagnosis posts the JSON body and decodes the response", async () => {
    const payload = {
      conditions: [{ id: "c_1", name: "Common cold", probability: 0.42 }],
      should_stop: false,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.computeDiagnosis({
      sex: "male",
      age: 30,
      evidence: [{ id: "s_1", choice_id: "present" }],
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/diagnosis");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sex: "male",
      age: 30,
      evidence: [{ id: "s_1", choice_id: "present" }],
    });
  });

  test("getMatchingObservations repeats array query params", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "s_1", label: "Cough" }]));
    const client = new OrchidClient({ fetch });
    await client.getMatchingObservations({
      phrase: "cough",
      type: ["symptom", "risk_factor"],
      maxResults: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("type")).toEqual(["symptom", "risk_factor"]);
    expect(url.searchParams.get("max_results")).toBe("5");
    expect(url.searchParams.get("phrase")).toBe("cough");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ symptoms_count: 1, conditions_count: 1, risk_factors_count: 0, lab_tests_count: 0, updated_at: "2024-01-01" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const info = await client.getDatabaseInfo();
    expect(info.symptoms_count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAllConditions().catch((err: unknown) => err);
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
    await expect(client.getConcept("c_1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAllLabTests()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAllRiskFactors({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/info")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_all_symptoms handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "s_1", name: "Cough", sex_filter: "both" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_all_symptoms");
    if (!tool) {
      throw new Error("get_all_symptoms tool missing");
    }
    const result = await tool.handler({ ageValue: 12, ageUnit: "month" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"s_1\",\"name\":\"Cough\",\"sex_filter\":\"both\"}]");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("age.unit")).toBe("month");
  });

  test("compute_triage handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ triage_level: "consultation", serious: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("compute_triage", { sex: "male" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("compute_triage", {
      sex: "female",
      age: 44,
      evidence: [{ id: "s_1", choice_id: "present", source: "initial" }],
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({ triage_level: "consultation", serious: [] });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sex: "female",
      age: 44,
      evidence: [{ id: "s_1", choice_id: "present", source: "initial" }],
    });
  });

  test("get_mentions handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "text too long" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_mentions", { text: "I have a cough" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
