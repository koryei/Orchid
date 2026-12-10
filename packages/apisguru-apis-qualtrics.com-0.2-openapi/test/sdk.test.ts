import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
      "POST /directories/{DirectoryId}/mailinglists/{MailingListId}/contacts",
      "GET /distributions",
      "POST /distributions",
      "GET /distributions/{DistributionId}/links",
      "DELETE /eventsubscriptions/",
      "POST /eventsubscriptions/",
      "GET /eventsubscriptions/{SubscriptionId}",
      "GET /survey-definitions/{SurveyId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDistributions forwards surveyId and decodes the envelope", async () => {
    const payload = { meta: { httpStatus: "200 - OK" }, result: { elements: [{ id: "EMD_1" }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getDistributions({ surveyId: "SV_123" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://fra1.qualtrics.com");
    expect(url.pathname).toBe("/API/v3/distributions");
    expect(url.searchParams.get("surveyId")).toBe("SV_123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the API token and JSON body for createContactInMailinglist", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: { httpStatus: "200 - OK" } }));
    const client = createClient({ fetch, apiToken: "secret-token" });
    await client.createContactInMailinglist("POOL_1", "CG_2", {
      email: "ada@example.com",
      firstName: "Ada",
      lastName: "Lovelace",
      unsubscribed: false,
    });
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/API/v3/directories/POOL_1/mailinglists/CG_2/contacts");
    expect(calls[0]?.headers.get("X-API-TOKEN")).toBe("secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      email: "ada@example.com",
      firstName: "Ada",
      lastName: "Lovelace",
      unsubscribed: false,
    });
  });

  test("percent-encodes path segments and honours a custom baseUrl", async () => {
    const payload = { meta: { httpStatus: "200 - OK" }, result: { elements: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/API/v3/" });
    const result = await client.retrieveDistributionLinks("EMD 1/2", { surveyId: "SV_9" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/API/v3/distributions/EMD%201%2F2/links");
    expect(url.searchParams.get("surveyId")).toBe("SV_9");
  });

  test("webhookDelete sends a DELETE with the subscription body", async () => {
    const payload = { meta: { httpStatus: "200 - OK" }, result: { result: { id: "WH_1" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const response = await client.webhookDelete({
      topics: "surveyengine.completedResponse.SV_1",
      publicationUrl: "https://hook.test/1",
    });
    expect(response).toEqual(payload);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/API/v3/eventsubscriptions/");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      topics: "surveyengine.completedResponse.SV_1",
      publicationUrl: "https://hook.test/1",
    });
  });

  test("getSurvey returns the raw survey definition object", async () => {
    const payload = { result: { SurveyID: "SV_1", SurveyName: "NPS" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const survey = await client.getSurvey("SV_1");
    expect(survey).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/API/v3/survey-definitions/SV_1");
  });

  test("getEventSubscriptions omits empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { id: "SUB_1" } }));
    const client = new OrchidClient({ fetch });
    await client.getEventSubscriptions("SUB_1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/API/v3/eventsubscriptions/SUB_1");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ result: { elements: [] } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDistributions({ surveyId: "SV_1" })).resolves.toEqual({
      result: { elements: [] },
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: { error: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSurvey("SV_1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ meta: { error: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDistributions({ surveyId: "SV_1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSurvey("SV_1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSurvey("SV_1", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/distributions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSurvey("SV_1")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /directories/{DirectoryId}/mailinglists/{MailingListId}/contacts",
      "GET /distributions",
      "POST /distributions",
      "GET /distributions/{DistributionId}/links",
      "DELETE /eventsubscriptions/",
      "POST /eventsubscriptions/",
      "GET /eventsubscriptions/{SubscriptionId}",
      "GET /survey-definitions/{SurveyId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_distributions handler executes the SDK call", async () => {
    const payload = { meta: { httpStatus: "200 - OK" }, result: { elements: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_distributions");
    if (!tool) {
      throw new Error("get_distributions tool missing");
    }
    const result = await tool.handler({ surveyId: "SV_1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("surveyId")).toBe("SV_1");
  });

  test("subscribe_to_response_event validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { id: "WH_1" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscribe_to_response_event", {
      body: { topics: "surveyengine.completedResponse.SV_1" },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("subscribe_to_response_event", {
      body: {
        topics: "surveyengine.completedResponse.SV_1",
        publicationUrl: "https://hook.test/1",
        encrypt: true,
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      topics: "surveyengine.completedResponse.SV_1",
      publicationUrl: "https://hook.test/1",
      encrypt: true,
    });
  });

  test("create_contact_in_mailinglist handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_contact_in_mailinglist", {
      directoryId: "POOL_1",
      mailingListId: "CG_1",
      contact: { email: "a@example.com" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
