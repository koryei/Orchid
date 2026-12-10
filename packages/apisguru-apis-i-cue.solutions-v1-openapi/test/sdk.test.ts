import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, fillPath, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: RequestInit["body"];
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body });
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
  test("declares 64 unique operations with operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(64);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(64);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("covers the parameterised administration and reporting paths", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("DELETE /administration/entity/{id}")).toBe(true);
    expect(keys.has("POST /administration/planning-level/lock")).toBe(true);
    expect(keys.has("GET /report/performance/sku-rationalization/{planningLevelId}")).toBe(true);
    expect(keys.has("POST /pricing/price-elasticity-of-demand")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOrganizations sends the Token header and decodes a JSON array", async () => {
    const payload = [{ id: 1, name: "Acme", isActive: true, token: "00000000-0000-0000-0000-000000000000" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.getOrganizations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.i-cue.solutions/administration/entity");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Token")).toBe("secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrganization posts a JSON body and returns the UUID", async () => {
    const uuid = "11111111-2222-3333-4444-555555555555";
    const { fetch, calls } = mockFetch(() => json(uuid));
    const client = createClient({ fetch });
    const created = await client.createOrganization({ name: "Acme", email: "ops@acme.test" });
    expect(created).toBe(uuid);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "Acme", email: "ops@acme.test" });
  });

  test("deletePlanningLevel fills and encodes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deletePlanningLevel(7, 42);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.i-cue.solutions/administration/planning-level/7/42");
  });

  test("forecast sends the planning level request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ hyperparameters: { periodicity: 12 }, timeSeries: [] }));
    const client = new OrchidClient({ fetch });
    const body = { method: "iCUE1", planningLevelId: "PL-1", startDate: "1/16/2016" };
    const response = await client.forecast(body);
    expect(response.hyperparameters?.periodicity).toBe(12);
    expect(calls[0]?.url).toBe("https://api.i-cue.solutions/forecast");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("forecastFromFile builds a multipart form with the required fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobId: 9 }));
    const client = new OrchidClient({ fetch });
    const response = await client.forecastFromFile({
      file: new Blob(["date,value\n1,2\n"], { type: "text/csv" }),
      method: "iCUE1",
      periodicity: 12,
    });
    expect(response).toEqual({ jobId: 9 });
    const form = calls[0]?.body;
    expect(form instanceof FormData).toBe(true);
    if (form instanceof FormData) {
      expect(form.get("Method")).toBe("iCUE1");
      expect(form.get("Periodicity")).toBe("12");
      expect(form.get("File")).toBeInstanceOf(Blob);
    }
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("getSkuRationalizationReport hits the nested reporting path", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "A", thresholdA: 0.8 }]));
    const client = new OrchidClient({ fetch });
    const rows = await client.getSkuRationalizationReport(3);
    expect(rows).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.i-cue.solutions/report/performance/sku-rationalization/3");
  });

  test("per-call token overrides the client token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, token: "client-token" });
    await client.setHyperparameters({ periodicity: 12 }, { token: "call-token" });
    expect(calls[0]?.headers.get("Token")).toBe("call-token");
    expect(calls[0]?.method).toBe("POST");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getHyperparameters()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ key: "iCUE1" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCommonModels()).resolves.toEqual([{ key: "iCUE1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUsers(5).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getHyperparameters()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUserUsageStatistics()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOrganizationPlanningLevels({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/report/user")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://api.i-cue.solutions" }).buildUrl("/report/user")).not.toThrow();
  });

  test("fillPath requires every placeholder", () => {
    expect(fillPath("/a/{id}/b/{name}", { id: 1, name: "x y" })).toBe("/a/1/b/x%20y");
    expect(() => fillPath("/a/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(64);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(64);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_hyperparameters handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ periodicity: 12, errorType: "None" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_hyperparameters");
    if (!tool) {
      throw new Error("get_hyperparameters tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"periodicity\":12,\"errorType\":\"None\"}");
  });

  test("forecast tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("forecast", { body: { method: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("forecast", {
      body: { method: "iCUE1", planningLevelId: "PL-1", startDate: "1/16/2016" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_user tool fills path parameters through the server", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_user", { entityId: 2, id: 9 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
    expect(calls[0]?.url).toBe("https://api.i-cue.solutions/administration/user/2/9");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(64);
  });
});
