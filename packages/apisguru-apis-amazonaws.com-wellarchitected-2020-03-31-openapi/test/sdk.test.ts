import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  WellArchitectedApiError,
  WellArchitectedClient,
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

const BASE = "https://wellarchitected.us-east-1.amazonaws.com";
const WORKLOAD_ID = "0123456789abcdef0123456789abcdef";
const PROFILE_ARN = "arn:aws:wellarchitected:us-east-1:123456789012:profile/abc123";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/consolidatedReport#Format")).toEqual({
      path: "/consolidatedReport",
      fragmentKeys: ["Format"],
    });
    expect(
      splitTemplate("/lenses/{LensAlias}#ClientRequestToken&LensStatus").fragmentKeys
    ).toEqual(["ClientRequestToken", "LensStatus"]);
    expect(splitTemplate("/workloads")).toEqual({ path: "/workloads", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/workloads/{WorkloadId}", { WorkloadId: WORKLOAD_ID })).toBe(
      `/workloads/${WORKLOAD_ID}`
    );
    expect(fillPath("/tags/{WorkloadArn}", { WorkloadArn: "arn:aws:wa:::w" })).toBe(
      "/tags/arn%3Aaws%3Awa%3A%3A%3Aw"
    );
    expect(() => fillPath("/workloads/{WorkloadId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("serverless")).toBe("serverless");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/lenses", { NextToken: undefined, MaxResults: undefined })).toBe("/lenses");
    expect(appendQuery("/lenses", { MaxResults: 5 })).toBe("/lenses?MaxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/lenses")).toBe(`${BASE}/lenses`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("WellArchitectedClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/lenses")).toBe(`${BASE}/lenses`);
    expect(new WellArchitectedClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://wellarchitected.eu-west-1.amazonaws.com/"
    );
  });

  test("getWorkload GETs the templated path and returns the workload", async () => {
    const { fetch, calls } = mockFetch(() => json({ Workload: { WorkloadId: WORKLOAD_ID } }));
    const client = new WellArchitectedClient({
      fetch,
      headers: { "X-Amz-Security-Token": "s" },
    });

    const res = await client.getWorkload({ WorkloadId: WORKLOAD_ID });

    expect(res.Workload?.WorkloadId).toBe(WORKLOAD_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workloads/${WORKLOAD_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("deleteWorkload sends ClientRequestToken as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new WellArchitectedClient({ fetch });

    await client.deleteWorkload({ WorkloadId: WORKLOAD_ID, ClientRequestToken: "tok" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/workloads/${WORKLOAD_ID}?ClientRequestToken=tok`);
  });

  test("createWorkload POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ WorkloadId: WORKLOAD_ID }));
    const client = new WellArchitectedClient({ fetch });

    const res = await client.createWorkload({
      WorkloadName: "payments",
      Description: "Payments platform",
      Environment: "PRODUCTION",
      Lenses: ["wellarchitected"],
      ClientRequestToken: "tok",
    });

    expect(res.WorkloadId).toBe(WORKLOAD_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/workloads`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.WorkloadName).toBe("payments");
    expect(sent.Lenses).toEqual(["wellarchitected"]);
  });

  test("getAnswer fills three path params and forwards the milestone query", async () => {
    const { fetch, calls } = mockFetch(() => json({ Answer: { QuestionId: "q1" } }));
    const client = new WellArchitectedClient({ fetch });

    const res = await client.getAnswer({
      WorkloadId: WORKLOAD_ID,
      LensAlias: "serverless",
      QuestionId: "q1",
      MilestoneNumber: 2,
    });

    expect(res.Answer?.QuestionId).toBe("q1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/workloads/${WORKLOAD_ID}/lensReviews/serverless/answers/q1?MilestoneNumber=2`
    );
  });

  test("getConsolidatedReport requires the fragment query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Metrics: [] }));
    const client = new WellArchitectedClient({ fetch });

    await client.getConsolidatedReport({ Format: "JSON", MaxResults: 15 });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/consolidatedReport?Format=JSON&MaxResults=15`);
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });

    await client.untagResource({ WorkloadArn: "arn:aws:wa:::w", tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/tags/arn%3Aaws%3Awa%3A%3A%3Aw");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("listWorkloads POSTs filters and keeps pagination in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ WorkloadSummaries: [], NextToken: "t2" }));
    const client = new WellArchitectedClient({ fetch });

    const res = await client.listWorkloads({ WorkloadNamePrefix: "pay", MaxResults: 10, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/workloadsSummaries?MaxResults=10&NextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.WorkloadNamePrefix).toBe("pay");
  });

  test("updateShareInvitation PATCHes the path template", async () => {
    const { fetch, calls } = mockFetch(() => json({ ShareInvitation: { WorkloadId: WORKLOAD_ID } }));
    const client = new WellArchitectedClient({ fetch });

    const res = await client.updateShareInvitation({
      ShareInvitationId: WORKLOAD_ID,
      ShareInvitationAction: "ACCEPT",
    });

    expect(res.ShareInvitation?.WorkloadId).toBe(WORKLOAD_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/shareInvitations/${WORKLOAD_ID}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).ShareInvitationAction).toBe("ACCEPT");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ WorkloadSummaries: [] });
    });
    const client = new WellArchitectedClient({ fetch, maxRetries: 2 });

    const res = await client.listWorkloads();

    expect(res.WorkloadSummaries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws WellArchitectedApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new WellArchitectedClient({ fetch });

    let caught: unknown;
    try {
      await client.getLens({ LensAlias: "serverless" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(WellArchitectedApiError);
    const apiError = caught as WellArchitectedApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new WellArchitectedClient({ fetch, maxRetries: 1 });

    await expect(client.getWorkload({ WorkloadId: WORKLOAD_ID })).rejects.toBeInstanceOf(
      WellArchitectedApiError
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
    const client = new WellArchitectedClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listLenses()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    const pathParams = {
      WorkloadId: WORKLOAD_ID,
      LensAlias: "serverless",
      ShareId: WORKLOAD_ID,
      ProfileArn: PROFILE_ARN,
      QuestionId: "q1",
      MilestoneNumber: 1,
      WorkloadArn: "arn:aws:wa:::w",
      ShareInvitationId: WORKLOAD_ID,
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, pathParams);
      expect(new URL(client.buildUrl(concrete)).origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 56 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(56);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(56);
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
    expect(findTool("GetWorkload")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetWorkload")?.inputSchema.safeParse({ WorkloadId: WORKLOAD_ID }).success).toBe(true);
    expect(findTool("GetWorkload")?.inputSchema.safeParse({ WorkloadId: "short" }).success).toBe(false);
    expect(
      findTool("GetProfile")?.inputSchema.safeParse({ ProfileArn: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("GetProfileTemplate")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "prod" } }));
    const client = new WellArchitectedClient({ fetch });

    const res = await callTool("ListTagsForResource", { WorkloadArn: "arn:aws:wa:::w" }, client);

    expect((res as { Tags?: Record<string, string> }).Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/arn%3Aaws%3Awa%3A%3A%3Aw`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });

    await expect(callTool("GetWorkload", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
