import { describe, expect, test } from "bun:test";
import { ApiError, NumbersClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  FetchPortingPortabilityInput,
  MCP_TOOLS,
  RequestIdInput,
  createFetchBulkEligibilityTool,
  createMcpTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const REQUEST_ID = `EC${"a".repeat(32)}`;
const PORT_IN_SID = `KW${"b".repeat(32)}`;
const PORTABILITY_SID = `KZ${"c".repeat(32)}`;
const ACCOUNT_SID = `AC${"d".repeat(32)}`;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /v1/HostedNumber/Eligibility/Bulk/{RequestId}",
      "GET /v1/Porting/PortIn/{PortInRequestSid}",
      "GET /v1/Porting/Portability/PhoneNumber/{PhoneNumber}",
      "GET /v1/Porting/Portability/{Sid}",
      "POST /v1/Porting/Portability",
    ]);
    expect(MCP_TOOLS.length).toBe(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("NumbersClient", () => {
  test("fetches a bulk eligibility check with basic auth", async () => {
    const mock = makeFetch([jsonResponse({ request_id: REQUEST_ID, status: "COMPLETE" })]);
    const client = createClient({
      fetch: mock.fetch,
      credentials: { accountSid: ACCOUNT_SID, authToken: "token" },
    });
    const result = await client.fetchBulkEligibility(REQUEST_ID);

    expect(result.status).toBe("COMPLETE");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://numbers.twilio.com");
    expect(url.pathname).toBe(`/v1/HostedNumber/Eligibility/Bulk/${REQUEST_ID}`);
  });

  test("fetches a port in request by SID", async () => {
    const mock = makeFetch([jsonResponse({ port_in_request_sid: PORT_IN_SID })]);
    const client = new NumbersClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.fetchPortingPortInFetch(PORT_IN_SID);

    expect(result.port_in_request_sid).toBe(PORT_IN_SID);
    expect(mock.calls[0]?.url).toBe(`https://example.test/v1/Porting/PortIn/${PORT_IN_SID}`);
  });

  test("posts phone numbers as form data for bulk portability", async () => {
    const mock = makeFetch([jsonResponse({ sid: PORTABILITY_SID, status: "in-progress" }, 202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createPortingBulkPortability(["+16175551212", "+16175551213"]);

    expect(result.status).toBe("in-progress");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const body = new URLSearchParams(call?.body ?? "");
    expect(body.getAll("PhoneNumbers")).toEqual(["+16175551212", "+16175551213"]);
  });

  test("passes TargetAccountSid as a query parameter", async () => {
    const mock = makeFetch([jsonResponse({ portable: true, number_type: "MOBILE" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchPortingPortability("+16175551212", ACCOUNT_SID);

    expect(result.portable).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(decodeURIComponent(url.pathname)).toBe(
      "/v1/Porting/Portability/PhoneNumber/+16175551212"
    );
    expect(url.searchParams.get("TargetAccountSid")).toBe(ACCOUNT_SID);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ sid: PORTABILITY_SID, status: "completed" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchPortingBulkPortability(PORTABILITY_SID);

    expect(result.status).toBe("completed");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ sid: PORTABILITY_SID }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.fetchPortingBulkPortability(PORTABILITY_SID);

    expect(result.sid).toBe(PORTABILITY_SID);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fetchBulkEligibility(REQUEST_ID)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a path segment containing traversal characters", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.fetchPortingPortInFetch("../admin")).rejects.toThrow("Unsafe path segment");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("fetch_bulk_eligibility validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ request_id: REQUEST_ID, status: "IN_PROGRESS" })]);
    const tool = createFetchBulkEligibilityTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ requestId: REQUEST_ID });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe("IN_PROGRESS");
    expect(mock.calls.length).toBe(1);
    expect(findTool("fetch_bulk_eligibility")?.method).toBe("GET");
  });

  test("all MCP_TOOLS handlers execute end to end", async () => {
    const mock = makeFetch([
      jsonResponse({ request_id: REQUEST_ID }),
      jsonResponse({ port_in_request_sid: PORT_IN_SID }),
      jsonResponse({ sid: PORTABILITY_SID }, 202),
      jsonResponse({ portable: false }),
      jsonResponse({ sid: PORTABILITY_SID, status: "completed" }),
    ]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const inputs: unknown[] = [
      { requestId: REQUEST_ID },
      { portInRequestSid: PORT_IN_SID },
      { phoneNumbers: ["+16175551212"] },
      { phoneNumber: "+16175551212" },
      { sid: PORTABILITY_SID },
    ];
    expect(tools.length).toBe(inputs.length);

    const results: unknown[] = [];
    for (let index = 0; index < tools.length; index++) {
      const tool = tools[index];
      const input = inputs[index];
      if (!tool) continue;
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
      results.push(await tool.handler(input));
    }
    expect(results.length).toBe(5);
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "GET", "GET"]);
    expect(results[4]).toEqual({ sid: PORTABILITY_SID, status: "completed" });
  });

  test("RequestIdInput rejects a malformed SID", () => {
    expect(RequestIdInput.safeParse({ requestId: "EC123" }).success).toBe(false);
  });

  test("FetchPortingPortabilityInput rejects unknown properties", () => {
    const parsed = FetchPortingPortabilityInput.safeParse({
      phoneNumber: "+16175551212",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
