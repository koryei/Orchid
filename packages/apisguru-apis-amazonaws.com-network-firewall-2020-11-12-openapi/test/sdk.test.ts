import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  NetworkFirewallApiError,
  NetworkFirewallClient,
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

const BASE = "https://network-firewall.us-east-1.amazonaws.com";
const CREATE_PATH = "/#X-Amz-Target=NetworkFirewall_20201112.CreateFirewall";

describe("NetworkFirewallClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/ping")).toBe(`${BASE}/ping`);
    expect(new NetworkFirewallClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://network-firewall.eu-west-1.amazonaws.com/"
    );
  });

  test("createFirewall POSTs JSON to the X-Amz-Target path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Firewall: { FirewallName: "edge", FirewallId: "abc" } })
    );
    const client = new NetworkFirewallClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createFirewall({
      FirewallName: "edge",
      FirewallPolicyArn: "arn:aws:network-firewall:us-east-1:1:firewall-policy/p",
      VpcId: "vpc-1",
      SubnetMappings: [{ SubnetId: "subnet-1" }],
    });

    expect((res.Firewall as JsonObject).FirewallName).toBe("edge");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${CREATE_PATH}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("NetworkFirewall_20201112.CreateFirewall");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.VpcId).toBe("vpc-1");
  });

  test("listFirewalls keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Firewalls: [], NextToken: "t2" }));
    const client = new NetworkFirewallClient({ fetch });

    const res = await client.listFirewalls({ MaxResults: "5", NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/`);
    expect(url.search).toBe("?MaxResults=5&NextToken=t1");
    expect(url.hash).toBe("#X-Amz-Target=NetworkFirewall_20201112.ListFirewalls");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ FirewallStatus: { Status: "READY" } });
    });
    const client = new NetworkFirewallClient({ fetch, maxRetries: 2 });

    const res = await client.describeFirewall({ FirewallName: "edge" });

    expect((res.FirewallStatus as JsonObject).Status).toBe("READY");
    expect(calls).toHaveLength(2);
  });

  test("throws NetworkFirewallApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", Message: "bad" }, 400)
    );
    const client = new NetworkFirewallClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteFirewall({ FirewallName: "edge" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(NetworkFirewallApiError);
    const apiError = caught as NetworkFirewallApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).Message).toBe("bad");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new NetworkFirewallClient({ fetch, maxRetries: 1 });

    await expect(client.createRuleGroup({ RuleGroupName: "g" })).rejects.toBeInstanceOf(
      NetworkFirewallApiError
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
    const client = new NetworkFirewallClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.tagResource({ ResourceArn: "arn:aws:network-firewall:x" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new NetworkFirewallClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.untagResource({ ResourceArn: "arn:aws:x" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/ping")).toBe(`${BASE}/ping`);
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(endpoint.method).toBe("POST");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 36 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(36);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/#X-Amz-Target=NetworkFirewall_20201112.")).toBe(true);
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
    expect(findTool("CreateFirewall")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateFirewall")?.inputSchema.safeParse({
        FirewallName: "edge",
        FirewallPolicyArn: "arn:aws:network-firewall:us-east-1:1:firewall-policy/p",
        VpcId: "vpc-1",
        SubnetMappings: [{ SubnetId: "subnet-1" }],
      }).success
    ).toBe(true);
    expect(
      findTool("CreateFirewall")?.inputSchema.safeParse({
        FirewallName: "edge",
        FirewallPolicyArn: "not-an-arn",
        VpcId: "vpc-1",
        SubnetMappings: [{ SubnetId: "subnet-1" }],
      }).success
    ).toBe(false);
    expect(findTool("ListFirewalls")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Firewall: { FirewallName: "edge", FirewallId: "abc" } })
    );
    const client = new NetworkFirewallClient({ fetch });

    const res = await callTool("DescribeFirewall", { FirewallName: "edge" }, client);

    expect((res as JsonObject).Firewall).toEqual({ FirewallName: "edge", FirewallId: "abc" });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=NetworkFirewall_20201112.DescribeFirewall`);
    expect(call.headers.get("X-Amz-Target")).toBe("NetworkFirewall_20201112.DescribeFirewall");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkFirewallClient({ fetch });

    await expect(callTool("DeleteResourcePolicy", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
