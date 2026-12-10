import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  SDK_ENDPOINTS,
  TARGET_HEADER,
  VoiceIdApiError,
  VoiceIdClient,
  appendQuery,
  createClient,
  endpointFor,
  regionEndpoint,
  resolveSameOrigin,
  targetFor,
  type JsonObject,
} from "../src/client";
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

const BASE = "https://voiceid.us-east-1.amazonaws.com";
const TARGET = "/#X-Amz-Target=VoiceID.";
const DOMAIN = "d1y2m3n4o5p6q7r8s9t0uv";
const WATCHLIST = "w1y2m3n4o5p6q7r8s9t0uv";
const FRAUDSTER = "id#f1y2m3n4o5p6q7r8s9t0";
const JOB = "j1y2m3n4o5p6q7r8s9t0uv";
const ARN = `arn:aws:voiceid:us-east-1:123456789012:domain/${DOMAIN}`;

describe("VoiceIdClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://voiceid.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl(`${TARGET}ListDomains`)).toBe(
      `${BASE}${TARGET}ListDomains`
    );
    expect(new VoiceIdClient({ region: "eu-west-1" }).buildUrl(`${TARGET}ListDomains`)).toBe(
      `https://voiceid.eu-west-1.amazonaws.com${TARGET}ListDomains`
    );
  });

  test("createDomain POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Domain: { DomainId: DOMAIN, Name: "prod", DomainStatus: "ACTIVE" } })
    );
    const client = new VoiceIdClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 test" } });

    const res = await client.createDomain({
      Name: "prod",
      ServerSideEncryptionConfiguration: { KmsKeyId: "alias/voiceid" },
    });

    expect(res.Domain?.DomainId).toBe(DOMAIN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}${TARGET}CreateDomain`);
    expect(call.headers.get(TARGET_HEADER)).toBe("VoiceID.CreateDomain");
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Name: "prod",
      ServerSideEncryptionConfiguration: { KmsKeyId: "alias/voiceid" },
    });
  });

  test("describeDomain sends the domain identifier and returns the domain", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Domain: {
          DomainId: DOMAIN,
          Arn: ARN,
          DomainStatus: "ACTIVE",
          WatchlistDetails: { DefaultWatchlistId: WATCHLIST },
        },
      })
    );
    const client = new VoiceIdClient({ fetch });

    const res = await client.describeDomain({ DomainId: DOMAIN });

    expect(res.Domain?.WatchlistDetails?.DefaultWatchlistId).toBe(WATCHLIST);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET}DescribeDomain`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ DomainId: DOMAIN });
  });

  test("evaluateSession returns authentication and fraud detection results", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        DomainId: DOMAIN,
        SessionId: "id#s1y2m3n4o5p6q7r8s9t0",
        SessionName: "contact-1",
        StreamingStatus: "ENDED",
        AuthenticationResult: { Decision: "ACCEPT", Score: 91 },
        FraudDetectionResult: { Decision: "LOW_RISK", Reasons: ["KNOWN_FRAUDSTER"] },
      })
    );
    const client = new VoiceIdClient({ fetch });

    const res = await client.evaluateSession({
      DomainId: DOMAIN,
      SessionNameOrId: "contact-1",
    });

    expect(res.AuthenticationResult?.Decision).toBe("ACCEPT");
    expect(res.FraudDetectionResult?.Reasons).toEqual(["KNOWN_FRAUDSTER"]);
    expect(res.StreamingStatus).toBe("ENDED");
    expect(callAt(calls, 0).url).toBe(`${BASE}${TARGET}EvaluateSession`);
  });

  test("listDomains paginates with query parameters and a JSON body", async () => {
    let page = 0;
    const { fetch, calls } = mockFetch(() => {
      page += 1;
      if (page === 1) {
        return json({ DomainSummaries: [{ DomainId: DOMAIN }], NextToken: "n-2" });
      }
      return json({ DomainSummaries: [{ DomainId: WATCHLIST }] });
    });
    const client = new VoiceIdClient({ fetch });

    const first = await client.listDomains({ MaxResults: 1 });
    const second = await client.listDomains({ NextToken: first.NextToken });

    expect(first.NextToken).toBe("n-2");
    expect(second.DomainSummaries?.[0]?.DomainId).toBe(WATCHLIST);
    expect(callAt(calls, 0).url).toBe(`${BASE}/?MaxResults=1#X-Amz-Target=VoiceID.ListDomains`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/?NextToken=n-2#X-Amz-Target=VoiceID.ListDomains`);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ MaxResults: 1 });
  });

  test("delete operations send no response body and resolve to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new VoiceIdClient({ fetch });

    const res = await client.deleteWatchlist({ DomainId: DOMAIN, WatchlistId: WATCHLIST });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}${TARGET}DeleteWatchlist`);
  });

  test("tagResource and listTagsForResource round-trip a tag list", async () => {
    const tags = [{ Key: "env", Value: "prod" }];
    const { fetch, calls } = mockFetch((call) =>
      call.url.includes("ListTagsForResource") ? json({ Tags: tags }) : json({})
    );
    const client = new VoiceIdClient({ fetch });

    await client.tagResource({ ResourceArn: ARN, Tags: tags });
    const listed = await client.listTagsForResource({ ResourceArn: ARN });

    expect(listed.Tags).toEqual(tags);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ ResourceArn: ARN, Tags: tags });
    expect(callAt(calls, 1).url).toBe(`${BASE}${TARGET}ListTagsForResource`);
  });

  test("startSpeakerEnrollmentJob returns the created job", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Job: { JobId: JOB, JobStatus: "SUBMITTED", DomainId: DOMAIN } })
    );
    const client = new VoiceIdClient({ fetch });

    const res = await client.startSpeakerEnrollmentJob({
      DataAccessRoleArn: "arn:aws:iam::123456789012:role/voiceid",
      DomainId: DOMAIN,
      InputDataConfig: { S3Uri: "s3://bucket/in/manifest.json" },
      OutputDataConfig: { S3Uri: "s3://bucket/out" },
    });

    expect(res.Job?.JobStatus).toBe("SUBMITTED");
    expect(callAt(calls, 0).url).toBe(`${BASE}${TARGET}StartSpeakerEnrollmentJob`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ WatchlistSummaries: [] });
    });
    const client = new VoiceIdClient({ fetch, maxRetries: 2 });

    const res = await client.listWatchlists({ DomainId: DOMAIN });

    expect(res.WatchlistSummaries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws VoiceIdApiError with the parsed body on a non-retryable 481", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "domain not found" }, 481)
    );
    const client = new VoiceIdClient({ fetch });

    let caught: unknown;
    try {
      await client.describeDomain({ DomainId: DOMAIN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(VoiceIdApiError);
    const apiError = caught as VoiceIdApiError;
    expect(apiError.status).toBe(481);
    expect((apiError.body as JsonObject).message).toBe("domain not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new VoiceIdClient({ fetch, maxRetries: 1 });

    await expect(client.listSpeakers({ DomainId: DOMAIN })).rejects.toBeInstanceOf(
      VoiceIdApiError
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
    const client = new VoiceIdClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listDomains()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new VoiceIdClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listDomains()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, `${TARGET}ListDomains`)).toBe(`${BASE}${TARGET}ListDomains`);
  });
});

describe("query and target helpers", () => {
  test("appendQuery drops empty values and keeps the target fragment last", () => {
    expect(appendQuery(`${TARGET}ListDomains`, { NextToken: undefined })).toBe(
      `${TARGET}ListDomains`
    );
    expect(appendQuery(`${TARGET}ListDomains`, { MaxResults: 5 })).toBe(
      `/?MaxResults=5#X-Amz-Target=VoiceID.ListDomains`
    );
    expect(appendQuery("/p?x=0#frag", { NextToken: "n" })).toBe("/p?x=0&NextToken=n#frag");
  });

  test("targetFor extracts the AWS JSON target from a path", () => {
    expect(targetFor(`${TARGET}ListDomains`)).toBe("VoiceID.ListDomains");
    expect(targetFor("/v1/plain")).toBeUndefined();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation with its real method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`POST ${TARGET}AssociateFraudster`)).toBe(true);
    expect(keys.has(`POST ${TARGET}CreateDomain`)).toBe(true);
    expect(keys.has(`POST ${TARGET}EvaluateSession`)).toBe(true);
    expect(keys.has(`POST ${TARGET}ListDomains`)).toBe(true);
    expect(keys.has(`POST ${TARGET}UpdateWatchlist`)).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith(TARGET)).toBe(true);
    }
  });

  test("endpointFor resolves operations and rejects unknown ones", () => {
    expect(endpointFor("ListDomains")).toEqual({
      method: "POST",
      path: `${TARGET}ListDomains`,
      operationId: "ListDomains",
    });
    expect(() => endpointFor("Missing" as "ListDomains")).toThrow(/Unknown operation/);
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

  test("input schemas are strict and reject invalid payloads", () => {
    expect(findTool("DescribeDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeDomain")?.inputSchema.safeParse({ domainId: DOMAIN }).success).toBe(
      true
    );
    expect(
      findTool("DescribeDomain")?.inputSchema.safeParse({ domainId: DOMAIN, unexpected: 1 }).success
    ).toBe(false);
    expect(findTool("DescribeDomain")?.inputSchema.safeParse({ domainId: "too-short" }).success).toBe(
      false
    );
    expect(findTool("ListDomains")?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Domain: { DomainId: DOMAIN, DomainStatus: "ACTIVE" } })
    );
    const client = new VoiceIdClient({ fetch });

    const res = await callTool("DescribeDomain", { domainId: DOMAIN }, client);

    expect((res as { Domain?: { DomainId?: string } }).Domain?.DomainId).toBe(DOMAIN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET}DescribeDomain`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ DomainId: DOMAIN });
  });

  test("handler executes a body-heavy SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Job: { JobId: JOB, JobStatus: "IN_PROGRESS" } })
    );
    const client = new VoiceIdClient({ fetch });

    const res = await callTool(
      "StartFraudsterRegistrationJob",
      {
        dataAccessRoleArn: "arn:aws:iam::123456789012:role/voiceid",
        domainId: DOMAIN,
        inputDataConfig: { S3Uri: "s3://bucket/in/manifest.json" },
        outputDataConfig: { S3Uri: "s3://bucket/out" },
      },
      client
    );

    expect((res as { Job?: { JobId?: string } }).Job?.JobId).toBe(JOB);
    const call = callAt(calls, 0);
    expect(call.headers.get(TARGET_HEADER)).toBe("VoiceID.StartFraudsterRegistrationJob");
    expect(JSON.parse(call.body ?? "{}").DataAccessRoleArn).toBe(
      "arn:aws:iam::123456789012:role/voiceid"
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VoiceIdClient({ fetch });

    await expect(callTool("DeleteSpeaker", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
