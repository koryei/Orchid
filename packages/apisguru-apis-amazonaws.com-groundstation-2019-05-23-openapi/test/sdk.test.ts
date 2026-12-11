import { describe, expect, test } from "bun:test";
import {
  GroundStationApiError,
  GroundStationClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://groundstation.us-east-1.amazonaws.com";
const CONTACT_ID = "11111111-2222-3333-4444-555555555555";
const SATELLITE_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const CONFIG_ARN = "arn:aws:groundstation:us-east-1:123456789012:config/tracking/1";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(splitTemplate("/config/{configType}/{configId}")).toEqual({
      path: "/config/{configType}/{configId}",
      fragmentKeys: [],
    });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/contact/{contactId}", { contactId: CONTACT_ID })).toBe(`/contact/${CONTACT_ID}`);
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/contact/{contactId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("tracking")).toBe("tracking");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("%252e%252e")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/config", { nextToken: undefined, maxResults: undefined })).toBe("/config");
    expect(appendQuery("/config", { maxResults: 5 })).toBe("/config?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    const hostile = JSON.parse('{"__proto__":"1"}') as Record<string, string>;
    expect(() => appendQuery("/p", hostile)).toThrow(/Forbidden query parameter name/);
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/config")).toBe(`${BASE}/config`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("https://user:pw@host.example.com", "/x")).toThrow(
      /credentials/
    );
  });
});

describe("GroundStationClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/config")).toBe(`${BASE}/config`);
    expect(new GroundStationClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://groundstation.eu-west-1.amazonaws.com/"
    );
  });

  test("describeContact GETs the templated path and returns the contact", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ contactId: CONTACT_ID, contactStatus: "SCHEDULED", groundStation: "us-east-1" })
    );
    const client = new GroundStationClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.describeContact({ contactId: CONTACT_ID });

    expect(res.contactStatus).toBe("SCHEDULED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/contact/${CONTACT_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("getConfig encodes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ configArn: CONFIG_ARN, configId: "1", name: "track", configData: {} })
    );
    const client = new GroundStationClient({ fetch });

    const res = await client.getConfig({ configId: "1", configType: "tracking" });

    expect(res.configArn).toBe(CONFIG_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/config/tracking/1`);
  });

  test("createConfig POSTs the JSON body to the collection path", async () => {
    const { fetch, calls } = mockFetch(() => json({ configId: "1", configType: "tracking" }));
    const client = new GroundStationClient({ fetch });

    await client.createConfig({
      name: "track",
      configData: { trackingConfig: { autotrack: "REQUIRED" } },
      tags: { env: "prod" },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/config`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("track");
    expect((sent.configData as JsonObject).trackingConfig).toEqual({ autotrack: "REQUIRED" });
    expect(sent.tags).toEqual({ env: "prod" });
  });

  test("listConfigs keeps pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ configList: [], nextToken: "t2" }));
    const client = new GroundStationClient({ fetch });

    const res = await client.listConfigs({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/config?maxResults=10&nextToken=t1`);
    expect(call.body).toBeUndefined();
  });

  test("listGroundStations sends satelliteId as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ groundStationList: [] }));
    const client = new GroundStationClient({ fetch });

    await client.listGroundStations({ satelliteId: SATELLITE_ID, maxResults: 5 });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/groundstation");
    expect(url.searchParams.get("satelliteId")).toBe(SATELLITE_ID);
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("listEphemerides keeps satelliteId in the body for that operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ ephemerides: [] }));
    const client = new GroundStationClient({ fetch });

    await client.listEphemerides({
      satelliteId: SATELLITE_ID,
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-02T00:00:00Z",
      maxResults: 2,
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/ephemerides?maxResults=2`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.satelliteId).toBe(SATELLITE_ID);
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GroundStationClient({ fetch });

    await client.untagResource({ resourceArn: CONFIG_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(CONFIG_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("untagResource requires the fragment query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GroundStationClient({ fetch });

    await expect(client.call({ op: "UntagResource", resourceArn: CONFIG_ARN })).rejects.toThrow(
      /Missing required query parameter: tagKeys/
    );
    expect(calls).toHaveLength(0);
  });

  test("updateAgentStatus PUTs the aggregate status body", async () => {
    const { fetch, calls } = mockFetch(() => json({ agentId: CONTACT_ID }));
    const client = new GroundStationClient({ fetch });

    const res = await client.updateAgentStatus({
      agentId: CONTACT_ID,
      taskId: SATELLITE_ID,
      aggregateStatus: { status: "ACTIVE", signatureMap: { ok: true } },
      componentStatuses: [
        {
          capabilityArn: "arn:aws:groundstation::1:capability/1",
          componentType: "antenna",
          dataflowId: CONTACT_ID,
          status: "ACTIVE",
        },
      ],
    });

    expect(res.agentId).toBe(CONTACT_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/agent/${CONTACT_ID}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ configList: [] });
    });
    const client = new GroundStationClient({ fetch, maxRetries: 2 });

    const res = await client.listConfigs();

    expect(res.configList).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws GroundStationApiError with the parsed body on a 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "no such contact" }, 404));
    const client = new GroundStationClient({ fetch });

    let caught: unknown;
    try {
      await client.cancelContact({ contactId: CONTACT_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GroundStationApiError);
    const apiError = caught as GroundStationApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).message).toBe("no such contact");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new GroundStationClient({ fetch, maxRetries: 1 });

    await expect(client.getSatellite({ satelliteId: SATELLITE_ID })).rejects.toBeInstanceOf(
      GroundStationApiError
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
    const client = new GroundStationClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listSatellites()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GroundStationClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listMissionProfiles()).rejects.toThrow();
  });

  test("rejects a body carrying prototype-mutating keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GroundStationClient({ fetch });
    const tags = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;

    await expect(client.tagResource({ resourceArn: CONFIG_ARN, tags })).rejects.toThrow(
      /forbidden object key/
    );
    expect(calls).toHaveLength(0);
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        contactId: CONTACT_ID,
        configId: "1",
        configType: "tracking",
        dataflowEndpointGroupId: CONTACT_ID,
        ephemerisId: CONTACT_ID,
        missionProfileId: CONTACT_ID,
        agentId: CONTACT_ID,
        satelliteId: SATELLITE_ID,
        resourceArn: CONFIG_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });

  test("drops prototype keys from parsed responses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response('{"tags":{"__proto__":{"x":1},"env":"prod"}}', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new GroundStationClient({ fetch });

    const res = await client.listTagsForResource({ resourceArn: CONFIG_ARN });

    expect(res.tags).toEqual({ env: "prod" });
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 33 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(33);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("covers the documented collection paths with their methods", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("POST /contact")).toBe(true);
    expect(keys.has("DELETE /contact/{contactId}")).toBe(true);
    expect(keys.has("PUT /config/{configType}/{configId}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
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
    expect(findTool("DescribeContact")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeContact")?.inputSchema.safeParse({ contactId: "nope" }).success).toBe(
      false
    );
    expect(
      findTool("DescribeContact")?.inputSchema.safeParse({ contactId: CONTACT_ID }).success
    ).toBe(true);
    expect(findTool("GetConfig")?.inputSchema.safeParse({ configId: CONTACT_ID }).success).toBe(
      false
    );
    expect(
      findTool("GetConfig")?.inputSchema.safeParse({ configId: CONTACT_ID, configType: "bogus" })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new GroundStationClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: CONFIG_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(CONFIG_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GroundStationClient({ fetch });

    await expect(callTool("DescribeContact", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("handler rejects prototype-polluting input", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GroundStationClient({ fetch });
    const hostile = JSON.parse(
      '{"resourceArn":"arn:aws:x","tags":{"__proto__":{"a":1}}}'
    ) as JsonObject;

    await expect(callTool("TagResource", hostile, client)).rejects.toThrow(/forbidden object key/);
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
