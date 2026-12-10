import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DEPRECATED_OPERATION_IDS,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  WorklinkApiError,
  WorklinkClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://worklink.us-east-1.amazonaws.com";
const FLEET_ARN = "arn:aws:worklink:us-east-1:123456789012:fleet/abcdef0123456789";

describe("WorklinkClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listFleets")).toBe(`${BASE}/listFleets`);
    expect(new WorklinkClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://worklink.eu-west-1.amazonaws.com/"
    );
  });

  test("createFleet POSTs JSON to the fleet path", async () => {
    const { fetch, calls } = mockFetch(() => json({ FleetArn: FLEET_ARN }));
    const client = new WorklinkClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createFleet({ FleetName: "acme-fleet", DisplayName: "Acme" });

    expect(res.FleetArn).toBe(FLEET_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/createFleet`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.FleetName).toBe("acme-fleet");
    expect(sent.DisplayName).toBe("Acme");
  });

  test("describeDomain sends the fleet ARN and domain name", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DomainName: "internal.example.com", DomainStatus: "ACTIVE" })
    );
    const client = new WorklinkClient({ fetch });

    const res = await client.describeDomain({
      FleetArn: FLEET_ARN,
      DomainName: "internal.example.com",
    });

    expect(res.DomainStatus).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describeDomain`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.FleetArn).toBe(FLEET_ARN);
    expect(sent.DomainName).toBe("internal.example.com");
  });

  test("listTagsForResource GETs the templated tags path with an encoded ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { team: "platform" } }));
    const client = new WorklinkClient({ fetch });

    const res = await client.listTagsForResource(FLEET_ARN);

    expect(res.Tags?.team).toBe("platform");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(FLEET_ARN)}`);
  });

  test("untagResource DELETEs with tagKeys in the query before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorklinkClient({ fetch });

    await client.untagResource(FLEET_ARN, ["team", "env"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(FLEET_ARN)}?tagKeys=team&tagKeys=env#tagKeys`
    );
  });

  test("tagResource POSTs the tag map to the templated tags path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorklinkClient({ fetch });

    await client.tagResource(FLEET_ARN, { Tags: { team: "platform" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(FLEET_ARN)}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Tags).toEqual({ team: "platform" });
  });

  test("listDevices keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Devices: [], NextToken: "tok-2" }));
    const client = new WorklinkClient({ fetch });

    const res = await client.listDevices({
      FleetArn: FLEET_ARN,
      MaxResults: 5,
      NextToken: "tok-1",
    });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/listDevices?NextToken=tok-1&MaxResults=5`);
  });

  test("appendQuery handles fragments, arrays and empty values", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: ["1", "2"] })).toBe("/plain?a=1&a=2");
    expect(appendQuery("/plain", { a: true, b: 3 })).toBe("/plain?a=true&b=3");
  });

  test("fillPath substitutes and percent-encodes placeholders", () => {
    expect(fillPath("/tags/{ResourceArn}", { ResourceArn: "a/b c" })).toBe("/tags/a%2Fb%20c");
    expect(() => fillPath("/tags/{ResourceArn}", {})).toThrow(/Missing path parameter/);
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ FleetArn: FLEET_ARN });
    });
    const client = new WorklinkClient({ fetch, maxRetries: 2 });

    const res = await client.createFleet({ FleetName: "acme-fleet" });

    expect(res.FleetArn).toBe(FLEET_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws WorklinkApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad request" }, 400)
    );
    const client = new WorklinkClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteFleet({ FleetArn: FLEET_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(WorklinkApiError);
    const apiError = caught as WorklinkApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidRequestException");
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new WorklinkClient({ fetch, maxRetries: 1 });

    await expect(client.listFleets()).rejects.toBeInstanceOf(WorklinkApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new WorklinkClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.signOutUser({ FleetArn: FLEET_ARN, Username: "alice" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new WorklinkClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteFleet({ FleetArn: FLEET_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listFleets")).toBe(`${BASE}/listFleets`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = client.operationPath(endpoint.operationId, { ResourceArn: FLEET_ARN });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
    }
    expect(() => client.operationPath("Nope")).toThrow(/Unknown operation/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every operation of the specification exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    expect(OPERATION_IDS).toHaveLength(33);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(33);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(1);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "DELETE")).toHaveLength(1);
  });

  test("records every deprecated operation of the specification", () => {
    expect(DEPRECATED_OPERATION_IDS).toHaveLength(33);
    expect(DEPRECATED_OPERATION_IDS).toContain("UntagResource");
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
    const createFleet = findTool("CreateFleet");
    expect(createFleet).toBeDefined();
    expect(createFleet?.inputSchema.safeParse({}).success).toBe(false);
    expect(createFleet?.inputSchema.safeParse({ FleetName: "acme-fleet" }).success).toBe(true);
    expect(createFleet?.inputSchema.safeParse({ FleetName: "Not A Fleet!" }).success).toBe(false);
    expect(findTool("DeleteFleet")?.inputSchema.safeParse({ FleetArn: "short" }).success).toBe(false);
    expect(
      findTool("DeleteFleet")?.inputSchema.safeParse({ FleetArn: FLEET_ARN }).success
    ).toBe(true);
    expect(findTool("ListFleets")?.inputSchema.safeParse({ MaxResults: 0 }).success).toBe(false);
    expect(findTool("ListFleets")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("UntagResource")?.inputSchema.safeParse({ ResourceArn: FLEET_ARN }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ FleetSummaryList: [{ FleetArn: FLEET_ARN }], NextToken: null })
    );
    const client = new WorklinkClient({ fetch });

    const res = await callTool("ListFleets", { MaxResults: 2 }, client);

    const summaries =
      (res as { FleetSummaryList?: Array<{ FleetArn?: string }> }).FleetSummaryList ?? [];
    expect(summaries[0]?.FleetArn).toBe(FLEET_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/listFleets?MaxResults=2`);
    expect(call.method).toBe("POST");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).MaxResults).toBe(2);
  });

  test("handler routes path parameters for templated operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "prod" } }));
    const client = new WorklinkClient({ fetch });

    const res = await callTool("ListTagsForResource", { ResourceArn: FLEET_ARN }, client);

    expect((res as { Tags?: Record<string, string> }).Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(FLEET_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorklinkClient({ fetch });

    await expect(callTool("DescribeFleetMetadata", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
