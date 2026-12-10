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
  url: URL;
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /campagne",
      "POST /comptage",
      "GET /credit",
      "POST /dellistenoire",
      "POST /getlistenoire",
      "POST /hlr",
      "POST /repertoire",
      "PUT /repertoire",
      "POST /setlistenoire",
      "POST /shortlink",
      "POST /sms",
      "POST /smsmulti",
      "POST /subaccount",
      "PUT /subaccount",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCredit sends keyid and credit as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ etat: { credit: 10, quantite: "100" } }));
    const client = new OrchidClient({ fetch, keyid: "client-key" });
    const result = await client.getCredit({ credit: "1" });
    expect(result).toEqual({ etat: { credit: 10, quantite: "100" } });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe("/cgi-bin/credit");
    expect(call?.url.searchParams.get("keyid")).toBe("client-key");
    expect(call?.url.searchParams.get("credit")).toBe("1");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getCampagne returns the raw binary report as text", async () => {
    const { fetch, calls } = mockFetch(() => new Response("PK\u0003\u0004zip", { status: 200 }));
    const client = createClient({ fetch, keyid: "k" });
    const report = await client.getCampagne({
      rapportCampagne: "1",
      date_deb: "2024-01-01 00:00",
      date_fin: "2024-01-31 23:59",
    });
    expect(report).toBe("PK\u0003\u0004zip");
    const url = calls[0]?.url;
    expect(url?.searchParams.get("rapportCampagne")).toBe("1");
    expect(url?.searchParams.get("date_deb")).toBe("2024-01-01 00:00");
    expect(url?.searchParams.get("date_fin")).toBe("2024-01-31 23:59");
  });

  test("sendSms posts a JSON body and decodes the SMS response", async () => {
    const payload = { etat: { etat: [{ code: 0, message: "hello world!", tel: "0680010203" }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.sendSms({
      keyid: "k",
      num: "0680010203",
      sms: "hello world!",
      emetteur: "iSendPro",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url.pathname).toBe("/cgi-bin/sms");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      keyid: "k",
      num: "0680010203",
      sms: "hello world!",
      emetteur: "iSendPro",
    });
  });

  test("repertoire uses PUT and forwards the request body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ etat: { etat: [{ code: "0", message: "ok", repertoireId: "42", tel: "0612345678" }] } })
    );
    const client = new OrchidClient({ fetch });
    await client.repertoire({
      keyid: "k",
      num: ["0612345678"],
      repertoireEdit: "add",
      repertoireId: "42",
    });
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url.pathname).toBe("/cgi-bin/repertoire");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      keyid: "k",
      num: ["0612345678"],
      repertoireEdit: "add",
      repertoireId: "42",
    });
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ etat: {} }, 429, { "Retry-After": "0" }) : json({ etat: { etat: [] } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.setListeNoire({ setlisteNoire: "1", num: "0612345678", keyid: "k" })
    ).resolves.toEqual({ etat: { etat: [] } });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ etat: {} }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getHlr({ getHLR: "1", keyid: "k", num: ["0612345678"] }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors and keeps the error body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ etat: { etat: [{ code: "400", message: "bad" }] } }, 400)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .comptage({ comptage: "1", keyid: "k", num: "06", sms: "hi" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ etat: { etat: [{ code: "400", message: "bad" }] } });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sendSms({ keyid: "k", num: "06", sms: "hi" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getCredit({ credit: "2", keyid: "k" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("builds same-origin URLs and rejects unsafe protocols", () => {
    const client = new OrchidClient();
    expect(client.buildUrl("/credit").origin).toBe("https://apirest.isendpro.com");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/credit")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_credit handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ etat: { credit: 5 } }));
    const tools = createMcpTools(new OrchidClient({ fetch, keyid: "k" }));
    const tool = tools.find((entry) => entry.name === "get_credit");
    if (!tool) {
      throw new Error("get_credit tool missing");
    }
    const result = await tool.handler({ credit: "1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"etat":{"credit":5}}');
  });

  test("send_sms handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ etat: {} }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("send_sms", { keyid: "k", num: "06", sms: 42 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("send_sms", { keyid: "k", num: "06", sms: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
