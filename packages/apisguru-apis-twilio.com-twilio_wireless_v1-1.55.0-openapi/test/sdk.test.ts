import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./patch-tmp";

const COMMAND_SID = `DC${"a".repeat(32)}`;

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/Commands",
      "POST /v1/Commands",
      "DELETE /v1/Commands/{Sid}",
      "GET /v1/Commands/{Sid}",
      "GET /v1/RatePlans",
      "POST /v1/RatePlans",
      "DELETE /v1/RatePlans/{Sid}",
      "GET /v1/RatePlans/{Sid}",
      "POST /v1/RatePlans/{Sid}",
      "GET /v1/Sims",
      "DELETE /v1/Sims/{Sid}",
      "GET /v1/Sims/{Sid}",
      "POST /v1/Sims/{Sid}",
      "GET /v1/Sims/{SimSid}/DataSessions",
      "GET /v1/Sims/{SimSid}/UsageRecords",
      "GET /v1/UsageRecords",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(16);
  });
});

describe("OrchidClient", () => {
  test("listCommand forwards filters as query parameters", async () => {
    const payload = { commands: [{ sid: COMMAND_SID, status: "sent" }], meta: { page: 0, page_size: 50 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listCommand({ Status: "sent", Direction: "to_sim", PageSize: 10 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://wireless.twilio.com");
    expect(url.pathname).toBe("/v1/Commands");
    expect(url.searchParams.get("Status")).toBe("sent");
    expect(url.searchParams.get("Direction")).toBe("to_sim");
    expect(url.searchParams.get("PageSize")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createCommand posts a form-encoded body", async () => {
    const created = { sid: COMMAND_SID, status: "queued", command: "hello" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createCommand({ Command: "hello", Sim: "DE123" });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("Command")).toBe("hello");
    expect(body.get("Sim")).toBe("DE123");
  });

  test("fetchCommand and deleteCommand hit the instance path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ sid: COMMAND_SID })
    );
    const client = new OrchidClient({ fetch });
    const fetched = await client.fetchCommand(COMMAND_SID);
    expect(fetched.sid).toBe(COMMAND_SID);
    const deleted = await client.deleteCommand(COMMAND_SID);
    expect(deleted).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Commands/${COMMAND_SID}`);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/Commands/${COMMAND_SID}`);
  });

  test("rate plan CRUD hits list, create, fetch, update and delete paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ sid: "WP1", friendly_name: "f" })
    );
    const client = createClient({ fetch });
    await client.listRatePlan({ Page: 2 });
    await client.createRatePlan({ FriendlyName: "plan", DataLimit: 1000 });
    await client.fetchRatePlan("WP1");
    await client.updateRatePlan("WP1", { FriendlyName: "renamed" });
    await client.deleteRatePlan("WP1");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /v1/RatePlans",
      "POST /v1/RatePlans",
      "GET /v1/RatePlans/WP1",
      "POST /v1/RatePlans/WP1",
      "DELETE /v1/RatePlans/WP1",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Page")).toBe("2");
    expect(new URLSearchParams(calls[1]?.body ?? "").get("DataLimit")).toBe("1000");
    expect(new URLSearchParams(calls[3]?.body ?? "").get("FriendlyName")).toBe("renamed");
  });

  test("sim resources support list, fetch, update and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ sid: "DE1", status: "active" })
    );
    const client = new OrchidClient({ fetch });
    await client.listSim({ Status: "active", Iccid: "8901" });
    await client.fetchSim("DE1");
    await client.updateSim("DE1", { Status: "suspended", RatePlan: "WP1" });
    await client.deleteSim("DE1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "POST", "DELETE"]);
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("Status")).toBe("active");
    expect(listUrl.searchParams.get("Iccid")).toBe("8901");
    const updateBody = new URLSearchParams(calls[2]?.body ?? "");
    expect(updateBody.get("Status")).toBe("suspended");
    expect(updateBody.get("RatePlan")).toBe("WP1");
  });

  test("nested data session and usage record lists build the right URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({ usage_records: [], data_sessions: [] }));
    const client = new OrchidClient({ fetch });
    await client.listDataSession("DE9", { PageSize: 5 });
    await client.listUsageRecord("DE9", { Granularity: "daily", Start: "2024-01-01" });
    await client.listAccountUsageRecord({ Granularity: "all" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1/Sims/DE9/DataSessions",
      "/v1/Sims/DE9/UsageRecords",
      "/v1/UsageRecords",
    ]);
    const usageUrl = new URL(calls[1]?.url ?? "");
    expect(usageUrl.searchParams.get("Granularity")).toBe("daily");
    expect(usageUrl.searchParams.get("Start")).toBe("2024-01-01");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("Granularity")).toBe("all");
  });

  test("sends HTTP Basic authorization when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ sims: [] }));
    const client = new OrchidClient({ fetch, accountSid: "AC123", authToken: "secret" });
    await client.listSim();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ sims: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSim()).resolves.toEqual({ sims: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchSim("DE1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCommand()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSim()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSim({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and encodes path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/Sims")).toThrow("Unsupported protocol");
    const { fetch, calls } = mockFetch(() => json({ sid: "ok" }));
    await new OrchidClient({ fetch }).fetchSim("DE 1/2");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/Sims/DE%201%2F2");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listSim()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(16);
    expect(names.every((name) => /^[a-z][a-z0-9_]*$/.test(name))).toBe(true);
  });

  test("list_sim handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ sims: [{ sid: "DE1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sim");
    if (!tool) {
      throw new Error("list_sim tool missing");
    }
    const result = await tool.handler({ Status: "active" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ sims: [{ sid: "DE1" }] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Status")).toBe("active");
  });

  test("delete_command handler reports 204 as text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delete_command");
    if (!tool) {
      throw new Error("delete_command tool missing");
    }
    const result = await tool.handler({ Sid: COMMAND_SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_command", { Command: "" });
    expect(invalid.isError).toBe(true);
    const invalidSid = await server.callTool("fetch_command", { Sid: "nope" });
    expect(invalidSid.isError).toBe(true);
    const failure = await server.callTool("fetch_command", { Sid: COMMAND_SID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-twilio.com-twilio_wireless_v1-1.55.0-openapi");
    expect(server.version).toBe("1.55.0");
  });
});
