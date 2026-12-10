import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MigrationHubConfigApiError,
  MigrationHubConfigClient,
  OPERATION_PATHS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://migrationhub-config.us-east-1.amazonaws.com";
const TARGET_PREFIX = "AWSMigrationHubMultiAccountService";

describe("MigrationHubConfigClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/ping")).toBe(`${BASE}/ping`);
    expect(new MigrationHubConfigClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://migrationhub-config.eu-west-1.amazonaws.com/"
    );
  });

  test("createHomeRegionControl POSTs JSON with the AWS JSON protocol target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        HomeRegionControl: {
          ControlId: "hrc-1234567890ab",
          HomeRegion: "us-west-2",
          Target: { Type: "ACCOUNT", Id: "123456789012" },
          RequestedTime: "2024-01-31T12:00:00Z",
        },
      })
    );
    const client = new MigrationHubConfigClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createHomeRegionControl({
      HomeRegion: "us-west-2",
      Target: { Type: "ACCOUNT", Id: "123456789012" },
    });

    expect(res.HomeRegionControl?.ControlId).toBe("hrc-1234567890ab");
    expect(res.HomeRegionControl?.HomeRegion).toBe("us-west-2");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET_PREFIX}.CreateHomeRegionControl`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.CreateHomeRegionControl`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.HomeRegion).toBe("us-west-2");
    expect((sent.Target as JsonObject).Id).toBe("123456789012");
  });

  test("describeHomeRegionControls keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        HomeRegionControls: [
          { ControlId: "hrc-1234567890ab", HomeRegion: "us-west-2", Target: { Type: "ACCOUNT" } },
        ],
        NextToken: "next-token",
      })
    );
    const client = new MigrationHubConfigClient({ fetch });

    const res = await client.describeHomeRegionControls({
      HomeRegion: "us-west-2",
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.HomeRegionControls?.[0]?.ControlId).toBe("hrc-1234567890ab");
    expect(res.NextToken).toBe("next-token");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=${TARGET_PREFIX}.DescribeHomeRegionControls`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.HomeRegion).toBe("us-west-2");
  });

  test("getHomeRegion POSTs an empty JSON object and returns the home region", async () => {
    const { fetch, calls } = mockFetch(() => json({ HomeRegion: "eu-central-1" }));
    const client = new MigrationHubConfigClient({ fetch });

    const res = await client.getHomeRegion();

    expect(res.HomeRegion).toBe("eu-central-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET_PREFIX}.GetHomeRegion`);
    expect(call.body).toBe("{}");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ HomeRegion: "us-east-1" });
    });
    const client = new MigrationHubConfigClient({ fetch, maxRetries: 2 });

    const res = await client.getHomeRegion();

    expect(res.HomeRegion).toBe("us-east-1");
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and gives up after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MigrationHubConfigClient({ fetch, maxRetries: 1 });

    await expect(
      client.createHomeRegionControl({
        HomeRegion: "us-west-2",
        Target: { Type: "ACCOUNT" },
      })
    ).rejects.toBeInstanceOf(MigrationHubConfigApiError);
    expect(calls).toHaveLength(2);
  });

  test("throws MigrationHubConfigApiError carrying the AWS error code and parsed body", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "home region not set" }, 400)
    );
    const client = new MigrationHubConfigClient({ fetch });

    let caught: unknown;
    try {
      await client.createHomeRegionControl({
        HomeRegion: "us-west-2",
        Target: { Type: "ACCOUNT" },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MigrationHubConfigApiError);
    const apiError = caught as MigrationHubConfigApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidInputException");
    expect((apiError.body as JsonObject).message).toBe("home region not set");
  });

  test("aborts when the request timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MigrationHubConfigClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getHomeRegion()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("appendQuery drops empty values and preserves the fragment", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 3 unique POST operations locked to the spec paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    expect(Object.keys(OPERATION_PATHS)).toHaveLength(3);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(3);
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${TARGET_PREFIX}.`)).toBe(true);
      expect(new URL(client.buildUrl(endpoint.path)).origin).toBe(BASE);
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
    expect(
      findTool("CreateHomeRegionControl")?.inputSchema.safeParse({ HomeRegion: "us-west-2" })
        .success
    ).toBe(false);
    expect(
      findTool("CreateHomeRegionControl")?.inputSchema.safeParse({
        HomeRegion: "us-west-2",
        Target: { Type: "ACCOUNT", Id: "123456789012" },
      }).success
    ).toBe(true);
    expect(
      findTool("DescribeHomeRegionControls")?.inputSchema.safeParse({ MaxResults: 500 }).success
    ).toBe(false);
    expect(
      findTool("DescribeHomeRegionControls")?.inputSchema.safeParse({ ControlId: "bad-id" })
        .success
    ).toBe(false);
    expect(
      findTool("DescribeHomeRegionControls")?.inputSchema.safeParse({
        ControlId: "hrc-1234567890ab",
        MaxResults: 10,
      }).success
    ).toBe(true);
    expect(findTool("GetHomeRegion")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ HomeRegionControls: [], NextToken: "next" }));
    const client = new MigrationHubConfigClient({ fetch });

    const res = await callTool("DescribeHomeRegionControls", { MaxResults: 2 }, client);

    expect((res as { NextToken?: string }).NextToken).toBe("next");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/?MaxResults=2#X-Amz-Target=${TARGET_PREFIX}.DescribeHomeRegionControls`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubConfigClient({ fetch });

    await expect(callTool("CreateHomeRegionControl", { HomeRegion: "us-west-2" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
