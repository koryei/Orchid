import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ManagedBlockchainQueryApiError,
  ManagedBlockchainQueryClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://managedblockchain-query.us-east-1.amazonaws.com";
const WALLET = "0x1234567890abcdef1234567890abcdef12345678";
const HASH = `0x${"a".repeat(64)}`;
const TOKEN = {
  tokenIdentifier: { network: "ETHEREUM_MAINNET" as const, contractAddress: WALLET },
  ownerIdentifier: { address: WALLET },
};

describe("URL helpers", () => {
  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/analyzer/{analyzerName}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control characters", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/list-transactions", { maxResults: undefined })).toBe(
      "/list-transactions"
    );
    expect(appendQuery("/list-transactions", { maxResults: 5 })).toBe(
      "/list-transactions?maxResults=5"
    );
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/get-transaction")).toBe(`${BASE}/get-transaction`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("ManagedBlockchainQueryClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/get-transaction")).toBe(`${BASE}/get-transaction`);
    expect(new ManagedBlockchainQueryClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://managedblockchain-query.eu-west-1.amazonaws.com/"
    );
  });

  test("getTransaction POSTs the JSON body and returns the transaction", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        transaction: {
          network: "ETHEREUM_MAINNET",
          transactionHash: HASH,
          transactionTimestamp: "2023-05-04T00:00:00Z",
          transactionIndex: 1,
          numberOfTransactions: 2,
          status: "FINAL",
          to: WALLET,
        },
      })
    );
    const client = new ManagedBlockchainQueryClient({
      fetch,
      headers: { "X-Amz-Security-Token": "s" },
    });

    const res = await client.getTransaction({ transactionHash: HASH, network: "ETHEREUM_MAINNET" });

    expect(res.transaction.status).toBe("FINAL");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/get-transaction`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.transactionHash).toBe(HASH);
    expect(sent.network).toBe("ETHEREUM_MAINNET");
  });

  test("getTokenBalance sends identifiers in the request body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        balance: "1000",
        atBlockchainInstant: { time: "2023-05-04T00:00:00Z" },
      })
    );
    const client = new ManagedBlockchainQueryClient({ fetch });

    const res = await client.getTokenBalance(TOKEN);

    expect(res.balance).toBe("1000");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.ownerIdentifier).toEqual({ address: WALLET });
  });

  test("batchGetTokenBalance returns both balances and per-item errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        tokenBalances: [{ balance: "5", atBlockchainInstant: {} }],
        errors: [
          {
            errorCode: "400",
            errorMessage: "bad token",
            errorType: "VALIDATION_EXCEPTION",
          },
        ],
      })
    );
    const client = new ManagedBlockchainQueryClient({ fetch });

    const res = await client.batchGetTokenBalance({ getTokenBalanceInputs: [TOKEN] });

    expect(res.tokenBalances).toHaveLength(1);
    expect(res.errors[0]?.errorType).toBe("VALIDATION_EXCEPTION");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(Array.isArray(sent.getTokenBalanceInputs)).toBe(true);
  });

  test("listTransactions keeps pagination in the query and filters in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ transactions: [], nextToken: "t2" }));
    const client = new ManagedBlockchainQueryClient({ fetch });

    const res = await client.listTransactions({
      address: WALLET,
      network: "BITCOIN_MAINNET",
      maxResults: 10,
      nextToken: "t1",
      sort: { sortBy: "TRANSACTION_TIMESTAMP", sortOrder: "DESCENDING" },
    });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/list-transactions?maxResults=10&nextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.address).toBe(WALLET);
    expect(sent.maxResults).toBeUndefined();
    expect(sent.sort).toEqual({
      sortBy: "TRANSACTION_TIMESTAMP",
      sortOrder: "DESCENDING",
    });
  });

  test("listTokenBalances and listTransactionEvents hit their own routes", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.includes("transaction-events")
        ? json({ events: [{ network: "ETHEREUM_MAINNET", transactionHash: HASH, eventType: "ETH_TRANSFER" }] })
        : json({ tokenBalances: [] })
    );
    const client = new ManagedBlockchainQueryClient({ fetch });

    await client.listTokenBalances({ tokenFilter: { network: "ETHEREUM_MAINNET" } });
    const events = await client.listTransactionEvents({
      transactionHash: HASH,
      network: "ETHEREUM_MAINNET",
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/list-token-balances`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/list-transaction-events`);
    expect(events.events[0]?.eventType).toBe("ETH_TRANSFER");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tokenBalances: [] });
    });
    const client = new ManagedBlockchainQueryClient({ fetch, maxRetries: 2 });

    const res = await client.listTokenBalances({ tokenFilter: { network: "ETHEREUM_MAINNET" } });

    expect(res.tokenBalances).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ManagedBlockchainQueryApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new ManagedBlockchainQueryClient({ fetch });

    let caught: unknown;
    try {
      await client.getTransaction({ transactionHash: HASH, network: "ETHEREUM_MAINNET" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ManagedBlockchainQueryApiError);
    const apiError = caught as ManagedBlockchainQueryApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ManagedBlockchainQueryClient({ fetch, maxRetries: 1 });

    await expect(
      client.listTransactionEvents({ transactionHash: HASH, network: "ETHEREUM_MAINNET" })
    ).rejects.toBeInstanceOf(ManagedBlockchainQueryApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ManagedBlockchainQueryClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.listTokenBalances({ tokenFilter: { network: "ETHEREUM_MAINNET" } })
    ).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetTransaction")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetTransaction")?.inputSchema.safeParse({
        transactionHash: HASH,
        network: "ETHEREUM_MAINNET",
      }).success
    ).toBe(true);
    expect(
      findTool("GetTransaction")?.inputSchema.safeParse({
        transactionHash: "nope",
        network: "ETHEREUM_MAINNET",
      }).success
    ).toBe(false);
    expect(
      findTool("ListTokenBalances")?.inputSchema.safeParse({
        tokenFilter: { network: "ETHEREUM_MAINNET" },
        maxResults: 500,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ balances: [], tokenBalances: [], errors: [] })
    );
    const client = new ManagedBlockchainQueryClient({ fetch });

    const res = await callTool(
      "BatchGetTokenBalance",
      { getTokenBalanceInputs: [TOKEN] },
      client
    );

    expect((res as { errors: unknown[] }).errors).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/batch-get-token-balance`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ManagedBlockchainQueryClient({ fetch });

    await expect(callTool("GetTransaction", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
