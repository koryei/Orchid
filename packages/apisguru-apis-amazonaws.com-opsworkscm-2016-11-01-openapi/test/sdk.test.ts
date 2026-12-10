import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  OpsWorksCmApiError,
  OpsWorksCmClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://opsworks-cm.us-east-1.amazonaws.com";
const SERVER_ARN =
  "arn:aws:opsworks-cm:us-west-2:123456789012:server/test-owcm-server/EXAMPLE-66b0-4196-8274-d1a2bEXAMPLE";

describe("OpsWorksCmClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeServers")).toBe(
      `${BASE}/#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeServers`
    );
    expect(new OpsWorksCmClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://opsworks-cm.eu-west-1.amazonaws.com/"
    );
  });

  test("associateNode POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ NodeAssociationStatusToken: "tok-node" }));
    const client = new OpsWorksCmClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.associateNode({
      ServerName: "my-server",
      NodeName: "node-1.example.com",
      EngineAttributes: [{ Name: "CHEF_ORGANIZATION", Value: "default" }],
    });

    expect(res.NodeAssociationStatusToken).toBe("tok-node");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=OpsWorksCM_V2016_11_01.AssociateNode`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("OpsWorksCM_V2016_11_01.AssociateNode");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ServerName).toBe("my-server");
    expect(sent.EngineAttributes).toEqual([{ Name: "CHEF_ORGANIZATION", Value: "default" }]);
  });

  test("describeBackups keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Backups: [{ BackupId: "b-1" }], NextToken: "tok-2" })
    );
    const client = new OpsWorksCmClient({ fetch });

    const res = await client.describeBackups({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeBackups`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("OpsWorksCM_V2016_11_01.DescribeBackups");
  });

  test("describeAccountAttributes sends an operation selector with an empty JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Attributes: [{ Name: "ServerLimit", Maximum: 10, Used: 1 }] })
    );
    const client = new OpsWorksCmClient({ fetch });

    const res = await client.describeAccountAttributes();

    expect(res.Attributes?.[0]?.Maximum).toBe(10);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeAccountAttributes`
    );
    expect(call.body).toBe("{}");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: [{ Key: "team", Value: "platform" }] });
    });
    const client = new OpsWorksCmClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceArn: SERVER_ARN });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws OpsWorksCmApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad input" }, 400)
    );
    const client = new OpsWorksCmClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteServer({ ServerName: "my-server" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OpsWorksCmApiError);
    const apiError = caught as OpsWorksCmApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new OpsWorksCmClient({ fetch, maxRetries: 1 });

    await expect(client.startMaintenance({ ServerName: "my-server" })).rejects.toBeInstanceOf(
      OpsWorksCmApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OpsWorksCmClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.tagResource({ ResourceArn: SERVER_ARN, Tags: [{ Key: "k", Value: "v" }] })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OpsWorksCmClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteBackup({ BackupId: "my-server-20200101" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeServers")).toBe(
      `${BASE}/#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeServers`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=OpsWorksCM_V2016_11_01.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    expect(OPERATION_IDS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=OpsWorksCM_V2016_11_01.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const associateNode = findTool("AssociateNode");
    expect(associateNode).toBeDefined();
    expect(associateNode?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      associateNode?.inputSchema.safeParse({
        ServerName: "my-server",
        NodeName: "node-1",
        EngineAttributes: [],
      }).success
    ).toBe(true);
    expect(findTool("DeleteBackup")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteBackup")?.inputSchema.safeParse({ BackupId: "1bad id" }).success).toBe(
      false
    );
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ ResourceArn: "nope", Tags: [] }).success
    ).toBe(false);
    expect(
      findTool("UpdateServerEngineAttributes")?.inputSchema.safeParse({
        ServerName: "my-server",
        AttributeName: "lower_case",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Servers: [{ ServerName: "my-server", Status: "HEALTHY" }] })
    );
    const client = new OpsWorksCmClient({ fetch });

    const res = await callTool(
      "DescribeServers",
      { ServerName: "my-server", MaxResults: 2 },
      client
    );

    const servers = (res as { Servers?: Array<{ ServerName?: string }> }).Servers ?? [];
    expect(servers[0]?.ServerName).toBe("my-server");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=2#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeServers`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("OpsWorksCM_V2016_11_01.DescribeServers");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).ServerName).toBe("my-server");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OpsWorksCmClient({ fetch });

    await expect(callTool("RestoreServer", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
