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

const EXPECTED_ENDPOINTS = [
  "GET /providers/Microsoft.Support/operations",
  "GET /providers/Microsoft.Support/services",
  "GET /providers/Microsoft.Support/services/{serviceName}",
  "GET /providers/Microsoft.Support/services/{serviceName}/problemClassifications",
  "GET /providers/Microsoft.Support/services/{serviceName}/problemClassifications/{problemClassificationName}",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.Support/checkNameAvailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
  "PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
  "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/checkNameAvailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
  "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and returns the operations payload", async () => {
    const payload = { value: [{ name: "Microsoft.Support/services/read", display: { provider: "Microsoft Support" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Support/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServices and getService hit the expected provider paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/services")
        ? json({ value: [{ name: "svc" }] })
        : json({ name: "svc", properties: { displayName: "Billing" } })
    );
    const client = createClient({ fetch });
    const services = await client.listServices();
    expect(services.value).toEqual([{ name: "svc" }]);
    const service = await client.getService("svc guid");
    expect(service.properties?.displayName).toBe("Billing");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Support/services");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/providers/Microsoft.Support/services/svc%20guid");
  });

  test("problem classification methods interpolate both path parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/problemClassifications") ? json({ value: [{ name: "pc" }] }) : json({ name: "pc" })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listProblemClassifications("svc");
    expect(list).toEqual({ value: [{ name: "pc" }] });
    await client.getProblemClassification("svc", "pc");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Support/services/svc/problemClassifications"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Support/services/svc/problemClassifications/pc"
    );
  });

  test("checkSupportTicketNameAvailability POSTs the body and uses the default subscription", async () => {
    const input = { name: "ticket1", type: "Microsoft.Support/supportTickets" as const };
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const out = await client.checkSupportTicketNameAvailability(input);
    expect(out.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Support/checkNameAvailability"
    );
  });

  test("listSupportTickets forwards $top and $filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-2" });
    const result = await client.listSupportTickets({ $top: 5, $filter: "status eq 'Open'" });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("status eq 'Open'");
  });

  test("support ticket get, update and create use GET, PATCH and PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "t1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-3" });
    await client.getSupportTicket("t1");
    await client.updateSupportTicket("t1", { severity: "critical" });
    await client.createSupportTicket("t1", { properties: { title: "x" } });
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH", "PUT"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(
        "/subscriptions/sub-3/providers/Microsoft.Support/supportTickets/t1"
      );
    }
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ severity: "critical" });
  });

  test("communication methods cover check availability, list, get and create", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-4" });
    await client.checkCommunicationNameAvailability("t1", { name: "c1", type: "Microsoft.Support/communications" });
    await client.listCommunications("t1", { $top: 10 });
    await client.getCommunication("t1", "c1");
    await client.createCommunication("t1", "c1", { properties: { subject: "hi", body: "there" } });
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "GET", "PUT"]);
    const paths = calls.map((c) => new URL(c.url).pathname);
    expect(paths[0]).toBe(
      "/subscriptions/sub-4/providers/Microsoft.Support/supportTickets/t1/checkNameAvailability"
    );
    expect(paths[1]).toBe(
      "/subscriptions/sub-4/providers/Microsoft.Support/supportTickets/t1/communications"
    );
    expect(paths[2]).toBe(
      "/subscriptions/sub-4/providers/Microsoft.Support/supportTickets/t1/communications/c1"
    );
    expect(paths[3]).toBe(
      "/subscriptions/sub-4/providers/Microsoft.Support/supportTickets/t1/communications/c1"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServices()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Support/operations")).toThrow("Unsupported protocol");
    const plain = new OrchidClient();
    expect(() => plain.getService("")).toThrow("Missing path parameter: serviceName");
  });

  test("requires a subscription id when none is configured", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listSupportTickets()).rejects.toThrow("Missing required parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("a handler executes the SDK call for every tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-9" }));
    const validInput: Record<string, unknown> = {
      operations_list: {},
      services_list: {},
      services_get: { serviceName: "svc" },
      problem_classifications_list: { serviceName: "svc" },
      problem_classifications_get: { serviceName: "svc", problemClassificationName: "pc" },
      support_tickets_check_name_availability: { input: { name: "n", type: "Microsoft.Support/supportTickets" } },
      support_tickets_list: {},
      support_tickets_get: { supportTicketName: "t1" },
      support_tickets_update: { supportTicketName: "t1", update: { severity: "moderate" } },
      support_tickets_create: { supportTicketName: "t1", ticket: { properties: { title: "t" } } },
      communications_check_name_availability: {
        supportTicketName: "t1",
        input: { name: "n", type: "Microsoft.Support/communications" },
      },
      communications_list: { supportTicketName: "t1" },
      communications_get: { supportTicketName: "t1", communicationName: "c1" },
      communications_create: {
        supportTicketName: "t1",
        communicationName: "c1",
        communication: { properties: { subject: "s", body: "b" } },
      },
    };
    expect(Object.keys(validInput).sort()).toEqual(tools.map((tool) => tool.name).sort());
    for (const tool of tools) {
      const result = await tool.handler(validInput[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(tools.length);
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("support_tickets_get", { supportTicketName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("support_tickets_get", { supportTicketName: "t1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools lists every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-support-2019-05-01-preview-swagger");
  });
});
