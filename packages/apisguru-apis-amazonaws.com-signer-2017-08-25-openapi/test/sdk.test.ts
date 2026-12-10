import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SignerApiError,
  SignerClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { fillPath, pathParamNames } from "../src/path";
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

const BASE = "https://signer.us-east-1.amazonaws.com";
const ARN = "arn:aws:signer:us-east-1:123456789012:/signing-profiles/My_Profile";

describe("SignerClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/signing-jobs")).toBe(`${BASE}/signing-jobs`);
    expect(new SignerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://signer.eu-west-1.amazonaws.com/"
    );
  });

  test("describeSigningJob GETs the templated job path", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobId: "job-1", status: "Succeeded" }));
    const client = new SignerClient({ fetch });

    const res = await client.describeSigningJob({ jobId: "job-1" });

    expect(res["jobId"]).toBe("job-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/signing-jobs/job-1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("startSigningJob POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobId: "job-2", jobOwner: "123456789012" }));
    const client = new SignerClient({ fetch });

    const res = await client.startSigningJob({
      source: { s3: { bucketName: "in", key: "unsigned.zip", version: "1" } },
      destination: { s3: { bucketName: "out", prefix: "signed/" } },
      profileName: "My_Profile",
      clientRequestToken: "token-1",
    });

    expect(res["jobId"]).toBe("job-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/signing-jobs`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent["profileName"]).toBe("My_Profile");
    expect(sent["clientRequestToken"]).toBe("token-1");
  });

  test("listSigningProfiles keeps query params before the fragment-less path", async () => {
    const { fetch, calls } = mockFetch(() => json({ profiles: [], nextToken: "tok-2" }));
    const client = new SignerClient({ fetch });

    const res = await client.listSigningProfiles({
      includeCanceled: true,
      maxResults: 5,
      statuses: ["Active", "Revoked"],
    });

    expect(res["nextToken"]).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/signing-profiles?includeCanceled=true&maxResults=5&statuses=Active&statuses=Revoked`
    );
    expect(call.method).toBe("GET");
  });

  test("untagResource expands array query values before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SignerClient({ fetch });

    await client.untagResource({ resourceArn: ARN, tagKeys: ["team", "env"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(ARN)}?tagKeys=team&tagKeys=env#tagKeys`
    );
  });

  test("removeProfilePermission encodes path params and sends revisionId as query", async () => {
    const { fetch, calls } = mockFetch(() => json({ revisionId: "rev-2" }));
    const client = new SignerClient({ fetch });

    const res = await client.removeProfilePermission({
      profileName: "My_Profile",
      statementId: "stmt 1",
      revisionId: "rev-1",
    });

    expect(res["revisionId"]).toBe("rev-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/signing-profiles/My_Profile/permissions/stmt%201?revisionId=rev-1#revisionId`
    );
    expect(call.method).toBe("DELETE");
  });

  test("getRevocationStatus sends every required query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ revokedEntities: [] }));
    const client = new SignerClient({ fetch });

    await client.getRevocationStatus({
      signatureTimestamp: "2024-01-01T00:00:00Z",
      platformId: "AWSIoT",
      profileVersionArn: ARN,
      jobArn: ARN,
      certificateHashes: ["hash-a", "hash-b"],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toContain(`${BASE}/revocations?`);
    expect(call.url).toContain("platformId=AWSIoT");
    expect(call.url).toContain("certificateHashes=hash-a&certificateHashes=hash-b");
    expect(call.url.endsWith("#signatureTimestamp&platformId&profileVersionArn&jobArn&certificateHashes")).toBe(
      true
    );
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { team: "platform" } });
    });
    const client = new SignerClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: ARN });

    expect(res["tags"]).toEqual({ team: "platform" });
    expect(calls).toHaveLength(2);
  });

  test("throws SignerApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "bad request" }, 400)
    );
    const client = new SignerClient({ fetch });

    let caught: unknown;
    try {
      await client.getSigningProfile({ profileName: "My_Profile" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SignerApiError);
    const apiError = caught as SignerApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject)["message"]).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("reads the error code from the x-amzn-errortype header", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ message: "nope" }), {
          status: 403,
          headers: { "x-amzn-errortype": "AccessDeniedException:http://internal" },
        })
    );
    const client = new SignerClient({ fetch });

    let caught: unknown;
    try {
      await client.cancelSigningProfile({ profileName: "My_Profile" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SignerApiError);
    expect((caught as SignerApiError).code).toBe("AccessDeniedException");
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new SignerClient({ fetch, maxRetries: 1 });

    await expect(client.listSigningJobs()).rejects.toBeInstanceOf(SignerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SignerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.tagResource({ resourceArn: ARN, tags: { a: "b" } })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SignerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.cancelSigningProfile({ profileName: "My_Profile" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/signing-jobs")).toBe(`${BASE}/signing-jobs`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{[^}]+\}/g, "placeholder");
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    expect(OPERATION_IDS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
  });

  test("covers every HTTP verb used by the specification", () => {
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect(methods).toEqual(new Set(["GET", "POST", "PUT", "DELETE"]));
  });
});

describe("path helpers", () => {
  test("fillPath substitutes and encodes placeholders", () => {
    expect(fillPath("/signing-profiles/{profileName}", { profileName: "a b" })).toBe(
      "/signing-profiles/a%20b"
    );
    expect(() => fillPath("/signing-jobs/{jobId}", {})).toThrow(/Missing required path parameter/);
  });

  test("pathParamNames lists placeholders in order", () => {
    expect(pathParamNames("/a/{x}/b/{y}")).toEqual(["x", "y"]);
    expect(pathParamNames("/plain")).toEqual([]);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: ["1", "2"] })).toBe("/plain?a=1&a=2");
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
    expect(findTool("StartSigningJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeSigningJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CancelSigningProfile")?.inputSchema.safeParse({ profileName: "x" }).success).toBe(
      false
    );
    expect(findTool("ListSigningJobs")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("PutSigningProfile")?.inputSchema.safeParse({ profileName: "My_Profile" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [{ jobId: "job-9" }] }));
    const client = new SignerClient({ fetch });

    const res = await callTool("ListSigningJobs", { status: "Succeeded", maxResults: 2 }, client);

    const jobs = (res as { jobs?: Array<{ jobId?: string }> }).jobs ?? [];
    expect(jobs[0]?.jobId).toBe("job-9");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/signing-jobs?status=Succeeded&maxResults=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SignerClient({ fetch });

    await expect(callTool("DescribeSigningJob", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
