/**
 * Tests for the Import/Export SDK, MCP server and XML helpers.
 *
 * Every network interaction is served by a deterministic in-memory fetch
 * mock, so the suite is stateful, offline and repeatable.
 */
import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ImportExportApiError,
  ImportExportClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, parseTemplate, resolveSameOrigin } from "../src/url";
import { buildXmlRequest, parseXml, unwrapRoot, type XmlObject } from "../src/xml";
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

/** Parses a recorded request body into the fields inside its envelope. */
function sentFields(call: RecordedCall): XmlObject {
  return unwrapRoot(parseXml(call.body ?? ""));
}

const BASE = DEFAULT_BASE_URL;

describe("URL helpers", () => {
  test("parseTemplate turns the documented fragment into fixed and required parameters", () => {
    expect(parseTemplate("/#Operation=CancelJob&Action=CancelJob")).toEqual({
      path: "/",
      fixed: { Operation: "CancelJob", Action: "CancelJob" },
      requiredKeys: [],
    });
    expect(parseTemplate("/finding/{id}#analyzerArn")).toEqual({
      path: "/finding/{id}",
      fixed: {},
      requiredKeys: ["analyzerArn"],
    });
    expect(parseTemplate("/jobs")).toEqual({ path: "/jobs", fixed: {}, requiredKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/jobs/{id}", { id: "j-1" })).toBe("/jobs/j-1");
    expect(fillPath("/tags/{arn}", { arn: "arn:aws:s3:::b" })).toBe("/tags/arn%3Aaws%3As3%3A%3A%3Ab");
    expect(() => fillPath("/jobs/{id}", {})).toThrow(/Missing required path/);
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
    expect(appendQuery("/", { MaxJobs: undefined, Marker: undefined })).toBe("/");
    expect(appendQuery("/", { MaxJobs: 5 })).toBe("/?MaxJobs=5");
    expect(appendQuery("/", { jobIds: ["a", "b"] })).toBe("/?jobIds=a&jobIds=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("XML helpers", () => {
  test("parseXml decodes nested, repeated and entity-escaped elements", () => {
    const doc = unwrapRoot(
      parseXml(
        '<?xml version="1.0"?><Root><Name>a &amp; b</Name><Jobs><member><JobId>j1</JobId></member><member><JobId>j2</JobId></member></Jobs><Empty/></Root>'
      )
    );
    expect(doc.Name).toBe("a & b");
    expect(doc.Empty).toBe("");
    const jobs = doc.Jobs as XmlObject;
    const members = jobs.member;
    expect(Array.isArray(members)).toBe(true);
    expect((members as XmlObject[]).map((member) => member.JobId)).toEqual(["j1", "j2"]);
  });

  test("buildXmlRequest wraps fields in the operation envelope and escapes text", () => {
    expect(buildXmlRequest("CancelJob", { JobId: "j1", APIVersion: undefined })).toBe(
      "<CancelJobRequest><JobId>j1</JobId></CancelJobRequest>"
    );
    expect(buildXmlRequest("CreateJob", { Manifest: "<a&b>", ValidateOnly: true })).toBe(
      "<CreateJobRequest><Manifest>&lt;a&amp;b&gt;</Manifest><ValidateOnly>true</ValidateOnly></CreateJobRequest>"
    );
  });
});

describe("ImportExportClient", () => {
  test("defaults to the documented endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new ImportExportClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://importexport.eu-west-1.amazonaws.com"
    );
  });

  test("cancelJob POSTs the fixed operation parameters and an XML body", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<CancelJobResult><Success>true</Success></CancelJobResult>")
    );
    const client = new ImportExportClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.cancelJob({ JobId: "j1" });

    expect(res.Success).toBe(true);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("Operation")).toBe("CancelJob");
    expect(url.searchParams.get("Action")).toBe("CancelJob");
    expect(call.headers.get("Content-Type")).toBe("text/xml");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.body).toBe("<CancelJobRequest><JobId>j1</JobId></CancelJobRequest>");
  });

  test("cancelJobQuery GETs with every parameter in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<CancelJobResult><Success>false</Success></CancelJobResult>")
    );
    const client = new ImportExportClient({ fetch });

    const res = await client.cancelJobQuery({ JobId: "j2", APIVersion: "1.0" });

    expect(res.Success).toBe(false);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.searchParams.get("JobId")).toBe("j2");
    expect(url.searchParams.get("APIVersion")).toBe("1.0");
    expect(url.searchParams.get("Operation")).toBe("CancelJob");
  });

  test("createJob serializes manifest, job type and validateOnly", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<CreateJobResult><JobId>j9</JobId><JobType>Import</JobType><Signature>sig</Signature><WarningMessage>w</WarningMessage></CreateJobResult>"
      )
    );
    const client = new ImportExportClient({ fetch });

    const res = await client.createJob({
      JobType: "Import",
      Manifest: "manifest-body",
      ValidateOnly: false,
    });

    expect(res.JobId).toBe("j9");
    expect(res.JobType).toBe("Import");
    expect(res.Signature).toBe("sig");
    expect(res.WarningMessage).toBe("w");
    const sent = sentFields(callAt(calls, 0));
    expect(sent.JobType).toBe("Import");
    expect(sent.Manifest).toBe("manifest-body");
    expect(sent.ValidateOnly).toBe("false");
  });

  test("getShippingLabel repeats array parameters in the request body", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<GetShippingLabelResult><ShippingLabelURL>https://label</ShippingLabelURL></GetShippingLabelResult>"
      )
    );
    const client = new ImportExportClient({ fetch });

    const res = await client.getShippingLabel({ jobIds: ["j1", "j2"], city: "Seattle" });

    expect(res.ShippingLabelURL).toBe("https://label");
    const body = callAt(calls, 0).body ?? "";
    expect(body.match(/<jobIds>/g)).toHaveLength(2);
    expect(body).toContain("<city>Seattle</city>");
  });

  test("getStatus parses the job pipeline fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<GetStatusResult><JobId>j1</JobId><JobType>Export</JobType><LocationCode>AtAWS</LocationCode><ProgressCode>Started</ProgressCode><ErrorCount>2</ErrorCount><ArtifactList><member><Description>d</Description><URL>u</URL></member></ArtifactList></GetStatusResult>"
      )
    );
    const client = new ImportExportClient({ fetch });

    const res = await client.getStatusQuery({ JobId: "j1" });

    expect(res.JobId).toBe("j1");
    expect(res.JobType).toBe("Export");
    expect(res.LocationCode).toBe("AtAWS");
    expect(res.ErrorCount).toBe(2);
    expect(res.ArtifactList).toEqual([{ Description: "d", URL: "u" }]);
    expect(new URL(callAt(calls, 0).url).searchParams.get("JobId")).toBe("j1");
  });

  test("listJobs parses the job list and pagination flag", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ListJobsResult><Jobs><member><JobId>j2</JobId><JobType>Import</JobType><IsCanceled>false</IsCanceled></member><member><JobId>j1</JobId></member></Jobs><IsTruncated>true</IsTruncated></ListJobsResult>"
      )
    );
    const client = new ImportExportClient({ fetch });

    const res = await client.listJobs({ MaxJobs: 2, Marker: "j3" });

    expect(res.IsTruncated).toBe(true);
    expect(res.Jobs?.map((job) => job.JobId)).toEqual(["j2", "j1"]);
    expect(res.Jobs?.[0]?.IsCanceled).toBe(false);
    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("MaxJobs")).toBe("2");
    expect(url.searchParams.get("Marker")).toBe("j3");
  });

  test("updateJob returns success and artifacts", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<UpdateJobResult><Success>true</Success><WarningMessage>ok</WarningMessage></UpdateJobResult>")
    );
    const client = new ImportExportClient({ fetch });

    const res = await client.updateJob({
      JobId: "j1",
      Manifest: "m",
      JobType: "Export",
      ValidateOnly: true,
    });

    expect(res.Success).toBe(true);
    expect(res.WarningMessage).toBe("ok");
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return xml("<ListJobsResult><IsTruncated>false</IsTruncated></ListJobsResult>");
    });
    const client = new ImportExportClient({ fetch, maxRetries: 2 });

    const res = await client.listJobsQuery();

    expect(res.IsTruncated).toBe(false);
    expect(calls).toHaveLength(2);
  });

  test("throws ImportExportApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ErrorResponse><Error><Code>InvalidAccessKeyId</Code><Message>denied</Message></Error></ErrorResponse>",
        403
      )
    );
    const client = new ImportExportClient({ fetch });

    let caught: unknown;
    try {
      await client.getStatus({ JobId: "j1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ImportExportApiError);
    const apiError = caught as ImportExportApiError;
    expect(apiError.status).toBe(403);
    const body = apiError.body as XmlObject;
    expect((body.Error as XmlObject).Message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ImportExportClient({ fetch, maxRetries: 1 });

    await expect(client.getStatus({ JobId: "j1" })).rejects.toBeInstanceOf(ImportExportApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ImportExportClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listJobs()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const spec = parseTemplate(endpoint.path);
      const url = new URL(client.buildUrl(fillPath(spec.path, {}), spec.fixed));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 12 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(12);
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
    expect(findTool("GetStatus")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetStatus")?.inputSchema.safeParse({ JobId: "j1" }).success).toBe(true);
    expect(findTool("CreateJob")?.inputSchema.safeParse({ JobType: "Import" }).success).toBe(false);
    expect(
      findTool("CreateJob")?.inputSchema.safeParse({
        JobType: "Move",
        Manifest: "m",
        ValidateOnly: true,
      }).success
    ).toBe(false);
    expect(findTool("GetShippingLabel")?.inputSchema.safeParse({ jobIds: [] }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<GetStatusResult><JobId>j1</JobId><ProgressCode>Done</ProgressCode></GetStatusResult>")
    );
    const client = new ImportExportClient({ fetch });

    const res = await callTool("GetStatus", { JobId: "j1" }, client);

    expect((res as { ProgressCode?: string }).ProgressCode).toBe("Done");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).searchParams.get("Operation")).toBe("GetStatus");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ListJobsResult/>"));
    const client = new ImportExportClient({ fetch });

    await expect(callTool("GetStatus", {} as JsonObject, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
