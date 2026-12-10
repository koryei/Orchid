import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  Inspector2ApiError,
  Inspector2Client,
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

const BASE = "https://inspector2.us-east-1.amazonaws.com";
const ACCOUNT = "123456789012";
const RESOURCE_ARN = "arn:aws:ecr:us-east-1:123456789012:repository/app";
const REPORT_ID = "11111111-2222-3333-4444-555555555555";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/encryptionkey/get#resourceType&scanType")).toEqual({
      path: "/encryptionkey/get",
      fragmentKeys: ["resourceType", "scanType"],
    });
    expect(splitTemplate("/tags/{resourceArn}#tagKeys").fragmentKeys).toEqual(["tagKeys"]);
    expect(splitTemplate("/findings/list")).toEqual({ path: "/findings/list", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: RESOURCE_ARN })).toBe(
      `/tags/${encodeURIComponent(RESOURCE_ARN)}`
    );
    expect(() => fillPath("/tags/{resourceArn}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/findings/list", { maxResults: undefined })).toBe("/findings/list");
    expect(appendQuery("/findings/list", { maxResults: 5 })).toBe("/findings/list?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/findings/list")).toBe(`${BASE}/findings/list`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("Inspector2Client", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/findings/list")).toBe(`${BASE}/findings/list`);
    expect(new Inspector2Client({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://inspector2.eu-west-1.amazonaws.com/"
    );
  });

  test("getMember POSTs the account ID body and returns the member", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ member: { accountId: ACCOUNT, relationshipStatus: "ENABLED" } })
    );
    const client = new Inspector2Client({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getMember({ accountId: ACCOUNT });

    expect(res.member?.relationshipStatus).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/members/get`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ accountId: ACCOUNT });
  });

  test("getEncryptionKey sends the fragment keys as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ kmsKeyId: "arn:aws:kms:us-east-1:1:key/k" }));
    const client = new Inspector2Client({ fetch });

    const res = await client.getEncryptionKey({
      resourceType: "AWS_ECR_REPOSITORY",
      scanType: "PACKAGE",
    });

    expect(res.kmsKeyId).toContain(":key/");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.pathname).toBe("/encryptionkey/get");
    expect(url.searchParams.get("resourceType")).toBe("AWS_ECR_REPOSITORY");
    expect(url.searchParams.get("scanType")).toBe("PACKAGE");
  });

  test("getEncryptionKey throws when a fragment key is missing", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch });
    const incomplete = { resourceType: "AWS_ECR_REPOSITORY" } as {
      resourceType: "AWS_ECR_REPOSITORY";
      scanType: "PACKAGE";
    };

    await expect(client.getEncryptionKey(incomplete)).rejects.toThrow(
      /Missing required query parameter/
    );
    expect(calls).toHaveLength(0);
  });

  test("listFindings keeps pagination in the query and the rest in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ findings: [], nextToken: "t2" }));
    const client = new Inspector2Client({ fetch });

    const res = await client.listFindings({ maxResults: 10, nextToken: "t1", filterCriteria: {} });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/findings/list?maxResults=10&nextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.maxResults).toBeUndefined();
    expect(sent.nextToken).toBeUndefined();
  });

  test("listTagsForResource GETs the encoded ARN path", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new Inspector2Client({ fetch });

    const res = await client.listTagsForResource({ resourceArn: RESOURCE_ARN });

    expect(res.tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch });

    await client.untagResource({ resourceArn: RESOURCE_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("updateEncryptionKey PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch });

    await client.updateEncryptionKey({
      kmsKeyId: "arn:aws:kms:us-east-1:123456789012:key/abc",
      resourceType: "AWS_EC2_INSTANCE",
      scanType: "NETWORK",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/encryptionkey/update`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.scanType).toBe("NETWORK");
  });

  test("getSbomExport posts the report ID and returns the report status", async () => {
    const { fetch, calls } = mockFetch(() => json({ reportId: REPORT_ID, status: "SUCCEEDED" }));
    const client = new Inspector2Client({ fetch });

    const res = await client.getSbomExport({ reportId: REPORT_ID });

    expect(res.status).toBe("SUCCEEDED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/sbomexport/get`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ reportId: REPORT_ID });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ members: [] });
    });
    const client = new Inspector2Client({ fetch, maxRetries: 2 });

    const res = await client.listMembers();

    expect(res.members).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws Inspector2ApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new Inspector2Client({ fetch });

    let caught: unknown;
    try {
      await client.enable({ resourceTypes: ["EC2"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Inspector2ApiError);
    const apiError = caught as Inspector2ApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new Inspector2Client({ fetch, maxRetries: 1 });

    await expect(client.getConfiguration()).rejects.toBeInstanceOf(Inspector2ApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Inspector2Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getConfiguration()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, { resourceArn: RESOURCE_ARN });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 46 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(46);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(46);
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
    expect(findTool("GetMember")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetMember")?.inputSchema.safeParse({ accountId: "123" }).success).toBe(false);
    expect(findTool("GetMember")?.inputSchema.safeParse({ accountId: ACCOUNT }).success).toBe(true);
    expect(findTool("GetEncryptionKey")?.inputSchema.safeParse({ resourceType: "NOPE" }).success).toBe(
      false
    );
    expect(
      findTool("CreateFindingsReport")?.inputSchema.safeParse({ reportFormat: "CSV" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));

    const client = new Inspector2Client({ fetch });
    const res = await callTool("ListTagsForResource", { resourceArn: RESOURCE_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch });

    await expect(callTool("GetMember", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
