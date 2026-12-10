import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FleetHubApiError,
  FleetHubClient,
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

const BASE = "https://api.fleethub.iot.us-east-1.amazonaws.com";
const APP_ID = "1a2b3c4d-1111-2222-3333-444455556666";
const APP_ARN = "arn:aws:iot:us-east-1:123456789012:application/1a2b3c4d";
const ROLE_ARN = "arn:aws:iam::123456789012:role/AWSIotFleetHub_abcdefg";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(splitTemplate("/applications").fragmentKeys).toEqual([]);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/applications/{applicationId}", { applicationId: APP_ID })).toBe(
      `/applications/${APP_ID}`
    );
    expect(fillPath("/tags/{resourceArn}", { resourceArn: APP_ARN })).toBe(
      `/tags/${encodeURIComponent(APP_ARN)}`
    );
    expect(() => fillPath("/applications/{applicationId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("block-1")).toBe("block-1");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/applications", { nextToken: undefined })).toBe("/applications");
    expect(appendQuery("/applications", { nextToken: "tok" })).toBe("/applications?nextToken=tok");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/applications")).toBe(`${BASE}/applications`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("FleetHubClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/applications")).toBe(`${BASE}/applications`);
    expect(new FleetHubClient({ region: "eu-west-1" }).buildUrl("/applications")).toBe(
      "https://api.fleethub.iot.eu-west-1.amazonaws.com/applications"
    );
  });

  test("createApplication POSTs the JSON body to /applications", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationId: APP_ID, applicationArn: APP_ARN }, 201)
    );
    const client = new FleetHubClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createApplication({
      applicationName: "fleet-console",
      roleArn: ROLE_ARN,
      tags: { env: "prod" },
    });

    expect(res.applicationId).toBe(APP_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/applications`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.applicationName).toBe("fleet-console");
    expect(sent.roleArn).toBe(ROLE_ARN);
  });

  test("listApplications forwards nextToken as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationSummaries: [{ applicationId: APP_ID }], nextToken: "next" })
    );
    const client = new FleetHubClient({ fetch });

    const res = await client.listApplications({ nextToken: "abc+/=" });

    expect(res.nextToken).toBe("next");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/applications");
    expect(url.searchParams.get("nextToken")).toBe("abc+/=");
  });

  test("deleteApplication sends clientToken and encodes the path", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 204));
    const client = new FleetHubClient({ fetch });

    await client.deleteApplication({ applicationId: APP_ID, clientToken: "token-1" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/applications/${APP_ID}`);
    expect(url.searchParams.get("clientToken")).toBe("token-1");
  });

  test("describeApplication GETs the application resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        applicationId: APP_ID,
        applicationArn: APP_ARN,
        applicationName: "fleet-console",
        applicationUrl: "https://example.com",
        applicationState: "ACTIVE",
        applicationCreationDate: 1,
        applicationLastUpdateDate: 2,
        roleArn: ROLE_ARN,
      })
    );
    const client = new FleetHubClient({ fetch });

    const res = await client.describeApplication({ applicationId: APP_ID });

    expect(res.applicationState).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/applications/${APP_ID}`);
  });

  test("updateApplication PATCHes only the mutable fields", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 202));
    const client = new FleetHubClient({ fetch });

    await client.updateApplication({
      applicationId: APP_ID,
      applicationName: "renamed",
      clientToken: "tok",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(new URL(call.url).pathname).toBe(`/applications/${APP_ID}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.applicationName).toBe("renamed");
    expect(sent.clientToken).toBe("tok");
    expect("applicationId" in sent).toBe(false);
  });

  test("listTagsForResource returns the tag map", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new FleetHubClient({ fetch });

    const res = await client.listTagsForResource({ resourceArn: APP_ARN });

    expect(res.tags).toEqual({ env: "prod" });
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(decodeURIComponent(new URL(call.url).pathname)).toBe(`/tags/${APP_ARN}`);
  });

  test("tagResource POSTs the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FleetHubClient({ fetch });

    await client.tagResource({ resourceArn: APP_ARN, tags: { team: "iot" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(decodeURIComponent(new URL(call.url).pathname)).toBe(`/tags/${APP_ARN}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).tags).toEqual({ team: "iot" });
  });

  test("untagResource requires tagKeys and expands them in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FleetHubClient({ fetch });

    await client.untagResource({ resourceArn: APP_ARN, tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe(`/tags/${APP_ARN}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ applicationSummaries: [] });
    });
    const client = new FleetHubClient({ fetch, maxRetries: 2 });

    const res = await client.listApplications();

    expect(res.applicationSummaries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws FleetHubApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new FleetHubClient({ fetch });

    let caught: unknown;
    try {
      await client.listApplications();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FleetHubApiError);
    const apiError = caught as FleetHubApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new FleetHubClient({ fetch, maxRetries: 1 });

    await expect(client.listApplications()).rejects.toBeInstanceOf(FleetHubApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FleetHubClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listApplications()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FleetHubClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listApplications()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        applicationId: APP_ID,
        resourceArn: APP_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 8 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(8);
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
    expect(findTool("DescribeApplication")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeApplication")?.inputSchema.safeParse({ applicationId: "not-a-uuid" }).success
    ).toBe(false);
    expect(
      findTool("CreateApplication")?.inputSchema.safeParse({ applicationName: "a" }).success
    ).toBe(false);
    expect(
      findTool("CreateApplication")?.inputSchema.safeParse({
        applicationName: "a",
        roleArn: ROLE_ARN,
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationSummaries: [{ applicationId: APP_ID }] })
    );
    const client = new FleetHubClient({ fetch });

    const res = await callTool("ListApplications", {}, client);

    expect((res as { applicationSummaries?: unknown[] }).applicationSummaries).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/applications`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FleetHubClient({ fetch });

    await expect(callTool("DescribeApplication", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
