import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  QldbApiError,
  QldbClient,
  SDK_ENDPOINTS,
  createClient,
  regionEndpoint,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://qldb.us-east-1.amazonaws.com";
const ARN = "arn:aws:qldb:us-east-1:123456789012:ledger/exampleLedger";
const STREAM_ID = "1b2n3nQ9zJkQpVtLmAbCdE";

describe("QldbClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://qldb.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl("/ledgers")).toBe(`${BASE}/ledgers`);
    expect(new QldbClient({ region: "ap-south-1" }).buildUrl("/ledgers")).toBe(
      "https://qldb.ap-south-1.amazonaws.com/ledgers"
    );
  });

  test("describeLedger GETs the encoded ledger path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Name: "exampleLedger", State: "ACTIVE", PermissionsMode: "STANDARD" })
    );
    const client = new QldbClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeLedger("exampleLedger");

    expect(res.State).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/ledgers/exampleLedger`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("createLedger POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Name: "exampleLedger", State: "CREATING", PermissionsMode: "STANDARD" })
    );
    const client = new QldbClient({ fetch });

    const res = await client.createLedger({ Name: "exampleLedger", PermissionsMode: "STANDARD" });

    expect(res.State).toBe("CREATING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/ledgers`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Name: "exampleLedger",
      PermissionsMode: "STANDARD",
    });
  });

  test("listLedgers forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Ledgers: [{ Name: "a" }, { Name: "b" }], NextToken: "tok-2" })
    );
    const client = new QldbClient({ fetch });

    const res = await client.listLedgers({ max_results: 2, next_token: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    expect(res.Ledgers).toHaveLength(2);
    expect(callAt(calls, 0).url).toBe(`${BASE}/ledgers?max_results=2&next_token=tok-1`);
  });

  test("untagResource repeats tag keys and keeps the path fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new QldbClient({ fetch });

    await client.untagResource(ARN, ["k1", "k2"]);

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/tags/${encodeURIComponent(ARN)}?tagKeys=k1&tagKeys=k2#tagKeys`
    );
    expect(callAt(calls, 0).method).toBe("DELETE");
  });

  test("getBlock POSTs an Ion address body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Block: { IonText: "{strandId:1}" }, Proof: { IonText: "[]" } })
    );
    const client = new QldbClient({ fetch });

    const res = await client.getBlock("exampleLedger", {
      BlockAddress: { IonText: "{strandId:1,sequenceNo:0}" },
    });

    expect(res.Block.IonText).toBe("{strandId:1}");
    expect(callAt(calls, 0).url).toBe(`${BASE}/ledgers/exampleLedger/block`);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      BlockAddress: { IonText: "{strandId:1,sequenceNo:0}" },
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Digest: "abc", DigestTipAddress: { IonText: "x" } });
    });
    const client = new QldbClient({ fetch, maxRetries: 2 });

    const res = await client.getDigest("exampleLedger");

    expect(res.Digest).toBe("abc");
    expect(calls).toHaveLength(2);
  });

  test("throws QldbApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "ledger not found" }, 480)
    );
    const client = new QldbClient({ fetch });

    let caught: unknown;
    try {
      await client.describeLedger("missing");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(QldbApiError);
    const apiError = caught as QldbApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("ledger not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new QldbClient({ fetch, maxRetries: 1 });

    await expect(client.getDigest("exampleLedger")).rejects.toBeInstanceOf(QldbApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new QldbClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeLedger("exampleLedger")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/ledgers")).toBe(`${BASE}/ledgers`);
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/ledgers/{name}", { name: "a b" })).toBe("/ledgers/a%20b");
    expect(() => expandPath("/ledgers/{name}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/ledgers/{name}", { name: ".." })).toThrow(/Invalid path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/ledgers", { max_results: undefined })).toBe("/ledgers");
    expect(appendQuery("/ledgers", { max_results: 5 })).toBe("/ledgers?max_results=5");
    expect(appendQuery("/tags/x#tagKeys", { tagKeys: ["a"] })).toBe("/tags/x?tagKeys=a#tagKeys");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /ledgers")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
    expect(keys.has("PATCH /ledgers/{name}/permissions-mode")).toBe(true);
  });

  test("covers the twenty documented QLDB operations", () => {
    expect(OPERATION_IDS).toHaveLength(20);
    expect(new Set(OPERATION_IDS).size).toBe(20);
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
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas are strict and reject invalid payloads", () => {
    expect(findTool("CreateLedger")?.inputSchema.safeParse({ Name: "a" }).success).toBe(false);
    expect(
      findTool("CreateLedger")?.inputSchema.safeParse({ Name: "a", PermissionsMode: "STANDARD" })
        .success
    ).toBe(true);
    expect(
      findTool("CreateLedger")?.inputSchema.safeParse({
        Name: "a",
        PermissionsMode: "STANDARD",
        unexpected: 1,
      }).success
    ).toBe(false);
    expect(findTool("ListLedgers")?.inputSchema.safeParse({ max_results: 500 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ StreamId: STREAM_ID }));
    const client = new QldbClient({ fetch });

    const res = await callTool(
      "DescribeJournalKinesisStream",
      { name: "exampleLedger", streamId: STREAM_ID },
      client
    );

    expect((res as { Stream?: unknown }).Stream).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/ledgers/exampleLedger/journal-kinesis-streams/${STREAM_ID}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new QldbClient({ fetch });

    await expect(callTool("DescribeLedger", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("shared client is a lazily created QldbClient", () => {
    expect(getSharedClient()).toBeInstanceOf(QldbClient);
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
