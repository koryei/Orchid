import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  Route53ApiError,
  Route53Client,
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

const BASE = "https://route53.amazonaws.com";
const HOSTED_ZONE_ID = "Z1D633PJN98FT9";
const HEALTH_CHECK_ID = "12345678-abcd-1234-ef01-1234567890ab";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/2013-04-01/hostedzonesbyvpc#vpcid&vpcregion")).toEqual({
      path: "/2013-04-01/hostedzonesbyvpc",
      fragmentKeys: ["vpcid", "vpcregion"],
    });
    expect(splitTemplate("/2013-04-01/testdnsanswer#hostedzoneid&recordname&recordtype").fragmentKeys).toEqual([
      "hostedzoneid",
      "recordname",
      "recordtype",
    ]);
    expect(splitTemplate("/2013-04-01/hostedzone")).toEqual({
      path: "/2013-04-01/hostedzone",
      fragmentKeys: [],
    });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/2013-04-01/hostedzone/{Id}", { Id: HOSTED_ZONE_ID })).toBe(
      `/2013-04-01/hostedzone/${HOSTED_ZONE_ID}`
    );
    expect(
      fillPath("/2013-04-01/tags/{ResourceType}/{ResourceId}", { ResourceType: "hostedzone", ResourceId: "a b" })
    ).toBe("/2013-04-01/tags/hostedzone/a%20b");
    expect(() => fillPath("/2013-04-01/hostedzone/{Id}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/2013-04-01/hostedzone", { marker: undefined, maxitems: undefined })).toBe(
      "/2013-04-01/hostedzone"
    );
    expect(appendQuery("/2013-04-01/hostedzone", { maxitems: "5" })).toBe(
      "/2013-04-01/hostedzone?maxitems=5"
    );
    expect(appendQuery("/2013-04-01/tags/x", { ResourceIds: ["a", "b"] })).toBe(
      "/2013-04-01/tags/x?ResourceIds=a&ResourceIds=b"
    );
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/2013-04-01/hostedzone")).toBe(`${BASE}/2013-04-01/hostedzone`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("Route53Client", () => {
  test("defaults to the documented endpoint and honours base URL overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2013-04-01/hostedzone")).toBe(`${BASE}/2013-04-01/hostedzone`);
    expect(new Route53Client({ baseUrl: "https://route53.us-gov.amazonaws.com/" }).buildUrl("/")).toBe(
      "https://route53.us-gov.amazonaws.com/"
    );
  });

  test("getHostedZone GETs the templated path and returns the zone", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        HostedZone: { Id: HOSTED_ZONE_ID, Name: "example.com.", CallerReference: "ref-1" },
        DelegationSet: { NameServers: ["ns-1.awsdns-01.com"] },
      })
    );
    const client = new Route53Client({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getHostedZone({ Id: HOSTED_ZONE_ID });

    expect(res.HostedZone.Name).toBe("example.com.");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2013-04-01/hostedzone/${HOSTED_ZONE_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createHostedZone POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        HostedZone: { Id: HOSTED_ZONE_ID, Name: "example.com.", CallerReference: "r" },
        ChangeInfo: {},
        DelegationSet: { NameServers: [] },
      })
    );
    const client = new Route53Client({ fetch });

    await client.createHostedZone({
      Name: "example.com.",
      CallerReference: "r",
      HostedZoneConfig: { PrivateZone: true },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/2013-04-01/hostedzone`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("example.com.");
    expect((sent.HostedZoneConfig as JsonObject).PrivateZone).toBe(true);
  });

  test("changeResourceRecordSets posts the change batch to the trailing-slash path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChangeInfo: { Id: "/change/C1", Status: "PENDING" } }));
    const client = new Route53Client({ fetch });

    const res = await client.changeResourceRecordSets({
      Id: HOSTED_ZONE_ID,
      ChangeBatch: {
        Comment: "add www",
        Changes: [
          {
            Action: "CREATE",
            ResourceRecordSet: {
              Name: "www.example.com.",
              Type: "A",
              TTL: 300,
              ResourceRecords: [{ Value: "192.0.2.44" }],
            },
          },
        ],
      },
    });

    expect(res.ChangeInfo.Status).toBe("PENDING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/2013-04-01/hostedzone/${HOSTED_ZONE_ID}/rrset/`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.ChangeBatch as JsonObject).Comment).toBe("add www");
  });

  test("listHostedZonesByVpc forwards required fragment query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ HostedZoneSummaries: [], MaxItems: "100" }));
    const client = new Route53Client({ fetch });

    await client.listHostedZonesByVpc({ vpcid: "vpc-1a2b3c4d", vpcregion: "us-east-1", maxitems: "10" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/2013-04-01/hostedzonesbyvpc");
    expect(url.searchParams.get("vpcid")).toBe("vpc-1a2b3c4d");
    expect(url.searchParams.get("vpcregion")).toBe("us-east-1");
    expect(url.searchParams.get("maxitems")).toBe("10");
  });

  test("listHostedZonesByVpc rejects a missing fragment query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53Client({ fetch });
    const missing = { vpcid: "vpc-1" } as { vpcid: string; vpcregion: "us-east-1" };

    await expect(client.listHostedZonesByVpc(missing)).rejects.toThrow(
      /Missing required query parameter: vpcregion/
    );
    expect(calls).toHaveLength(0);
  });

  test("testDnsAnswer sends record query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Nameserver: "ns-1.awsdns-01.com",
        RecordName: "www.example.com.",
        RecordType: "A",
        RecordData: ["192.0.2.44"],
        ResponseCode: "NOERROR",
        Protocol: "UDP",
      })
    );
    const client = new Route53Client({ fetch });

    const res = await client.testDnsAnswer({
      hostedzoneid: HOSTED_ZONE_ID,
      recordname: "www.example.com.",
      recordtype: "A",
    });

    expect(res.RecordData).toEqual(["192.0.2.44"]);
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/2013-04-01/testdnsanswer");
    expect(url.searchParams.get("recordtype")).toBe("A");
  });

  test("changeTagsForResource posts tags to the templated resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53Client({ fetch });

    await client.changeTagsForResource({
      ResourceType: "hostedzone",
      ResourceId: HOSTED_ZONE_ID,
      AddTags: [{ Key: "env", Value: "prod" }],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/2013-04-01/tags/hostedzone/${HOSTED_ZONE_ID}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    const addTags = sent.AddTags as Array<{ Key?: string }>;
    expect(addTags[0]?.Key).toBe("env");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ HostedZones: [], Marker: "", IsTruncated: false, MaxItems: "100" });
    });
    const client = new Route53Client({ fetch, maxRetries: 2 });

    const res = await client.listHostedZones();

    expect(res.HostedZones).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws Route53ApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "AccessDenied", message: "denied" }, 403));
    const client = new Route53Client({ fetch });

    let caught: unknown;
    try {
      await client.deleteHostedZone({ Id: HOSTED_ZONE_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Route53ApiError);
    const apiError = caught as Route53ApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new Route53Client({ fetch, maxRetries: 1 });

    await expect(client.getHealthCheck({ HealthCheckId: HEALTH_CHECK_ID })).rejects.toBeInstanceOf(
      Route53ApiError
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
    const client = new Route53Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getCheckerIpRanges()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        HostedZoneId: HOSTED_ZONE_ID,
        HealthCheckId: HEALTH_CHECK_ID,
        CidrCollectionId: "11111111-2222-3333-4444-555555555555",
        Name: "ksk1",
        Id: HOSTED_ZONE_ID,
        Version: 1,
        Type: "MAX_RRSETS_BY_ZONE",
        ResourceType: "hostedzone",
        ResourceId: HOSTED_ZONE_ID,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 70 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(70);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(70);
    for (const endpoint of SDK_ENDPOINTS) {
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
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetHostedZone")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetHostedZone")?.inputSchema.safeParse({ Id: HOSTED_ZONE_ID }).success).toBe(true);
    expect(
      findTool("ListHostedZonesByVPC")?.inputSchema.safeParse({ vpcid: "vpc-1", vpcregion: "not-a-region" })
        .success
    ).toBe(false);
    expect(
      findTool("ListHostedZonesByVPC")?.inputSchema.safeParse({ vpcid: "vpc-1", vpcregion: "us-east-1" }).success
    ).toBe(true);
    expect(
      findTool("ChangeResourceRecordSets")?.inputSchema.safeParse({
        Id: HOSTED_ZONE_ID,
        ChangeBatch: { Changes: [{ Action: "NOPE", ResourceRecordSet: { Name: "a.", Type: "A" } }] },
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        ResourceTagSet: {
          ResourceType: "hostedzone",
          ResourceId: HOSTED_ZONE_ID,
          Tags: [{ Key: "env", Value: "prod" }],
        },
      })
    );
    const client = new Route53Client({ fetch });

    const res = await callTool(
      "ListTagsForResource",
      { ResourceType: "hostedzone", ResourceId: HOSTED_ZONE_ID },
      client
    );

    const tagSet = (res as { ResourceTagSet?: { Tags?: Array<{ Key?: string }> } }).ResourceTagSet;
    expect(tagSet?.Tags?.[0]?.Key).toBe("env");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/2013-04-01/tags/hostedzone/${HOSTED_ZONE_ID}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53Client({ fetch });

    await expect(callTool("GetHostedZone", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
