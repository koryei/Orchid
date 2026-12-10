import { describe, expect, test } from "bun:test";
import { CorrentlyClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createCorrentlyTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body?: string;
}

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

const SPEC_ENDPOINTS: Array<[string, string]> = [
  ["GET", "/alternative/easee/lastSessions"],
  ["GET", "/alternative/ocpp/lastSessions"],
  ["GET", "/alternative/openmeter/activities"],
  ["GET", "/alternative/openmeter/meters"],
  ["GET", "/alternative/openmeter/readings"],
  ["GET", "/gsi/bestHour"],
  ["GET", "/gsi/dispatch"],
  ["GET", "/gsi/marketdata"],
  ["GET", "/gsi/prediction"],
  ["GET", "/metering/reading"],
  ["POST", "/metering/reading"],
  ["POST", "/quittung/commit"],
  ["POST", "/quittung/create"],
  ["POST", "/quittung/prepare"],
  ["POST", "/quittung/tse"],
  ["POST", "/quittung/tsedata"],
  ["POST", "/quittung/tsesignature"],
  ["GET", "/quittung/zugferd"],
  ["GET", "/stromkonto/balances"],
  ["GET", "/stromkonto/choices"],
  ["POST", "/stromkonto/login"],
  ["POST", "/stromkonto/prepareTransaction"],
  ["POST", "/stromkonto/register"],
  ["GET", "/tariff/components"],
  ["GET", "/tariff/slph0"],
  ["GET", "/wim/status"],
];

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(SPEC_ENDPOINTS.length);
    for (const [method, path] of SPEC_ENDPOINTS) {
      const matches = SDK_ENDPOINTS.filter((e) => e.method === method && e.path === path);
      expect(matches.length).toBe(1);
      expect(typeof matches[0]?.operationId).toBe("string");
    }
  });

  test("MCP_TOOLS covers every OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    for (const [method, path] of SPEC_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("stromkonto_balances")?.path).toBe("/stromkonto/balances");
  });
});

describe("CorrentlyClient", () => {
  test("gsiPrediction sends zip and key as query parameters", async () => {
    const mock = makeFetch([jsonResponse({ location: { city: "Karlsruhe", zip: "76131" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.gsiPrediction({ zip: "76131", key: "0xabc" });

    expect(result.location?.city).toBe("Karlsruhe");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.corrently.io");
    expect(url.pathname).toBe("/v2.0/gsi/prediction");
    expect(url.searchParams.get("zip")).toBe("76131");
    expect(url.searchParams.get("key")).toBe("0xabc");
  });

  test("meteringPost sends a JSON body and returns the decorated reading", async () => {
    const mock = makeFetch([jsonResponse({ "1.8.0": 1000, "1.8.1": 700, "1.8.2": 300 })]);
    const client = new CorrentlyClient({ fetch: mock.fetch });
    const reading = await client.meteringPost({ "1.8.0": 1000, account: "0xacc", secret: "s" });

    expect(reading["1.8.1"]).toBe(700);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ "1.8.0": 1000, account: "0xacc", secret: "s" });
  });

  test("stromkontoBalances returns the balance list", async () => {
    const mock = makeFetch([
      jsonResponse([{ balance: 20, haben: 20, soll: 0, variation: "gsb", txs: [{ txid: "t1", value: 5 }] }]),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const balances = await client.stromkontoBalances({ account: "0xacc" });

    expect(balances.length).toBe(1);
    expect(balances[0]?.variation).toBe("gsb");
    expect(balances[0]?.txs?.[0]?.txid).toBe("t1");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("account")).toBe("0xacc");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ wim_status: "Erfolgreiche Prüfung", wim_started: 1615914297977 }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const status = await client.wimStatus({ vid: "V123" });

    expect(status.wim_status).toBe("Erfolgreiche Prüfung");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([jsonResponse({ error: "unavailable" }, 503), jsonResponse([{ ap: 22.12, gp: 7.5 }])]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const tariffs = await client.tariffSLPH0({ zipcode: "69168" });

    expect(tariffs[0]?.ap).toBe(22.12);
    expect(mock.calls.length).toBe(2);
  });

  test("throws on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.ocppSessions()).rejects.toThrow("HTTP 404");
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a non-http base url protocol before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.gsiDispatch({ zip: "76131" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF sequences injected into header values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.omMeters()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("gsi_best_hour handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(true)]);
    const tools = createCorrentlyTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "gsi_best_hour");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ zip: "76131", hours: 2 });
    expect(parsed?.success).toBe(true);
    if (!tool || !parsed?.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2.0/gsi/bestHour");
    expect(url.searchParams.get("hours")).toBe("2");
  });

  test("stromkonto_login handler validates the email and posts it", async () => {
    const mock = makeFetch([jsonResponse({ status: "registered" })]);
    const tools = createCorrentlyTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "stromkonto_login");
    expect(tool?.inputSchema.safeParse({ email: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ email: "a@b.c", unexpected: 1 }).success).toBe(false);

    const ok = await tool?.handler({ email: "a@b.c" });
    expect(ok).toEqual({ status: "registered" });
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ email: "a@b.c" });
  });

  test("quittung_create handler posts the email body", async () => {
    const mock = makeFetch([jsonResponse("0xtoken")]);
    const tool = createCorrentlyTools({ fetch: mock.fetch }).find((entry) => entry.name === "quittung_create");
    if (!tool) throw new Error("quittung_create tool missing");

    const token = await tool.handler({ email: "demo@corrently.io" });
    expect(token).toBe("0xtoken");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ email: "demo@corrently.io" });
  });
});
