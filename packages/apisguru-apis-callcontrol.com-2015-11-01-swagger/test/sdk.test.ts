import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CallControlUser,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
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

const SPEC_KEYS = [
  "GET /api/2015-11-01/Complaints/{phoneNumber}",
  "GET /api/2015-11-01/Enterprise/GetUser/{phoneNumber}",
  "GET /api/2015-11-01/Enterprise/ShouldBlock/{phoneNumber}/{userPhoneNumber}",
  "POST /api/2015-11-01/Enterprise/UpsertUser",
  "POST /api/2015-11-01/Report",
  "GET /api/2015-11-01/Reputation/{phoneNumber}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_KEYS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getComplaints encodes the phone number path segment", async () => {
    const payload = {
      ComplaintsByEntity: { FTC: 4, FCC: 2 },
      LastComplaintDate: "2024-01-02T03:04:05Z",
      ReportedCallerName: "Telemarketer",
      Tags: ["robocall"],
      TotalNumberOfComplaints: 6,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "demo" });
    const result = await client.getComplaints("18008472911");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.callcontrol.com/api/2015-11-01/Complaints/18008472911");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("apiKey")).toBe("demo");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUser returns the enterprise user object", async () => {
    const user: CallControlUser = {
      PhoneNumber: "12066194123",
      BlockBehavior: "block",
      WhiteList: ["18008276655"],
    };
    const { fetch, calls } = mockFetch(() => json(user));
    const client = createClient({ fetch });
    await expect(client.getUser("12066194123")).resolves.toEqual(user);
    expect(calls[0]?.url).toBe(
      "https://api.callcontrol.com/api/2015-11-01/Enterprise/GetUser/12066194123"
    );
  });

  test("shouldBlock forwards both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json("voiceMail"));
    const client = new OrchidClient({ fetch });
    await expect(client.shouldBlock("13157244022", "12061231234")).resolves.toBe("voiceMail");
    expect(calls[0]?.url).toBe(
      "https://api.callcontrol.com/api/2015-11-01/Enterprise/ShouldBlock/13157244022/12061231234"
    );
  });

  test("upsertUser posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.upsertUser({ PhoneNumber: "17275567300", UseCommunityBlacklist: true });
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      PhoneNumber: "17275567300",
      UseCommunityBlacklist: true,
    });
  });

  test("reportCall posts the call report and tolerates an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.reportCall({ PhoneNumber: "18008276655", UnwantedCall: true });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      PhoneNumber: "18008276655",
      UnwantedCall: true,
    });
  });

  test("getReputation decodes the reputation payload", async () => {
    const reputation = { IsSpam: true, Confidence: 90, CallType: "Scam", Tags: ["fraud"] };
    const { fetch, calls } = mockFetch(() => json(reputation));
    const client = new OrchidClient({ fetch });
    await expect(client.getReputation("18008472911")).resolves.toEqual(reputation);
    expect(calls[0]?.url).toBe("https://api.callcontrol.com/api/2015-11-01/Reputation/18008472911");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ IsSpam: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getReputation("12061231234")).resolves.toEqual({ IsSpam: false });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getComplaints("18008472911").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser("12066194123")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReputation("18008472911")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getComplaints("18008472911", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and serialises query parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/2015-11-01/Report")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://api.callcontrol.com" });
    expect(client.buildUrl("/api/2015-11-01/Report", { verbose: true }).searchParams.get("verbose")).toBe(
      "true"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_reputation handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ IsSpam: true, Confidence: 75 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_reputation");
    if (!tool) {
      throw new Error("get_reputation tool missing");
    }
    const result = await tool.handler({ phoneNumber: "18008472911" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"IsSpam":true,"Confidence":75}');
  });

  test("should_block handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("should_block", { phoneNumber: "18008472911" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("should_block", {
      phoneNumber: "18008472911",
      userPhoneNumber: "12061231234",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("upsert_enterprise_user and report_call handlers post validated bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upsert = await server.callTool("upsert_enterprise_user", {
      user: { PhoneNumber: "17275567300", BlockBehavior: "block" },
    });
    expect(upsert.isError).toBeUndefined();
    const report = await server.callTool("report_call", {
      report: { PhoneNumber: "18008276655", CallerType: "RoboCall" },
    });
    expect(report.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(calls[0]?.url).toBe("https://api.callcontrol.com/api/2015-11-01/Enterprise/UpsertUser");
    expect(calls[1]?.url).toBe("https://api.callcontrol.com/api/2015-11-01/Report");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
