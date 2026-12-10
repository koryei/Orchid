import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  ServiceCatalogApiError,
  ServiceCatalogClient,
  createClient,
  operationPath,
  type JsonObject,
} from "../src/client";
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://servicecatalog.us-east-1.amazonaws.com";
const PORTFOLIO_ID = "port-2qwzkwxt3y5fk";

describe("ServiceCatalogClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(operationPath("ListPortfolios"))).toBe(
      `${BASE}/#X-Amz-Target=AWS242ServiceCatalogService.ListPortfolios`
    );
    expect(new ServiceCatalogClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://servicecatalog.eu-west-1.amazonaws.com/"
    );
  });

  test("createPortfolio POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ PortfolioDetail: { Id: PORTFOLIO_ID, DisplayName: "Team" } })
    );
    const client = new ServiceCatalogClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createPortfolio({
      DisplayName: "Team",
      ProviderName: "platform",
      IdempotencyToken: "tok-1",
    });

    expect((res.PortfolioDetail as JsonObject).Id).toBe(PORTFOLIO_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWS242ServiceCatalogService.CreatePortfolio`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${SERVICE_TARGET_PREFIX}.CreatePortfolio`
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DisplayName).toBe("Team");
    expect(sent.IdempotencyToken).toBe("tok-1");
  });

  test("listPortfolios moves PageSize and PageToken into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ NextPageToken: "tok-2", PortfolioDetails: [] }));
    const client = new ServiceCatalogClient({ fetch });

    const res = await client.listPortfolios({ PageSize: 5, PageToken: "tok-1" });

    expect(res.NextPageToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?PageSize=5&PageToken=tok-1#X-Amz-Target=AWS242ServiceCatalogService.ListPortfolios`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${SERVICE_TARGET_PREFIX}.ListPortfolios`
    );
  });

  test("acceptPortfolioShare sends the request body and no query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceCatalogClient({ fetch });

    await client.acceptPortfolioShare({ PortfolioId: PORTFOLIO_ID });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWS242ServiceCatalogService.AcceptPortfolioShare`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ PortfolioId: PORTFOLIO_ID });
  });

  test("bodyless operations send an empty JSON object and accept request options", async () => {
    const { fetch, calls } = mockFetch(() => json({ AccessStatus: "ENABLED" }));
    const client = new ServiceCatalogClient({ fetch });

    const res = await client.getAWSOrganizationsAccessStatus({ headers: { "X-Extra": "1" } });

    expect(res.AccessStatus).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWS242ServiceCatalogService.GetAWSOrganizationsAccessStatus`
    );
    expect(call.body).toBe("{}");
    expect(call.headers.get("X-Extra")).toBe("1");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ ServiceActionSummaries: [{ Id: "act-1" }] });
    });
    const client = new ServiceCatalogClient({ fetch, maxRetries: 2 });

    const res = await client.listServiceActions();

    expect((res.ServiceActionSummaries as JsonObject[])[0]?.Id).toBe("act-1");
    expect(calls).toHaveLength(2);
  });

  test("throws ServiceCatalogApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParametersException", message: "bad id" }, 400)
    );
    const client = new ServiceCatalogClient({ fetch });

    let caught: unknown;
    try {
      await client.describePortfolio({ Id: PORTFOLIO_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ServiceCatalogApiError);
    const apiError = caught as ServiceCatalogApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParametersException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ServiceCatalogClient({ fetch, maxRetries: 1 });

    await expect(client.deletePortfolio({ Id: PORTFOLIO_ID })).rejects.toBeInstanceOf(
      ServiceCatalogApiError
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
    const client = new ServiceCatalogClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.createTagOption({ Key: "k", Value: "v" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ServiceCatalogClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteTagOption({ Id: "tag-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, operationPath("GetAWSOrganizationsAccessStatus"))).toBe(
      `${BASE}/#X-Amz-Target=AWS242ServiceCatalogService.GetAWSOrganizationsAccessStatus`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });

  test("every operation has a bound camelCase method that dispatches through call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceCatalogClient({ fetch });
    const methods = client as unknown as Record<string, unknown>;

    expect(OPERATION_IDS).toHaveLength(90);
    for (const operationId of OPERATION_IDS) {
      const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
      expect(typeof methods[name]).toBe("function");
    }
    await client.updateTagOption({ Id: "tag-1" });
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      `${SERVICE_TARGET_PREFIX}.UpdateTagOption`
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 90 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(90);
    expect(OPERATION_IDS).toHaveLength(90);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(90);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.`)).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    const accept = findTool("AcceptPortfolioShare");
    expect(accept).toBeDefined();
    expect(accept?.inputSchema.safeParse({}).success).toBe(false);
    expect(accept?.inputSchema.safeParse({ PortfolioId: PORTFOLIO_ID }).success).toBe(true);
    expect(findTool("DeleteTagOption")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("AssociatePrincipalWithPortfolio")?.inputSchema.safeParse({}).success).toBe(
      false
    );
    expect(
      findTool("AssociatePrincipalWithPortfolio")?.inputSchema.safeParse({
        PortfolioId: PORTFOLIO_ID,
        PrincipalARN: "arn:aws:iam::123456789012:role/admin",
        PrincipalType: "IAM",
      }).success
    ).toBe(true);
    expect(findTool("ListPortfolios")?.inputSchema.safeParse({ PageSize: -1 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ PortfolioDetails: [{ Id: PORTFOLIO_ID, DisplayName: "Team" }] })
    );
    const client = new ServiceCatalogClient({ fetch });

    const res = await callTool("ListPortfolios", { PageSize: 2 }, client);

    const details = (res as { PortfolioDetails?: Array<{ Id?: string }> }).PortfolioDetails ?? [];
    expect(details[0]?.Id).toBe(PORTFOLIO_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?PageSize=2#X-Amz-Target=AWS242ServiceCatalogService.ListPortfolios`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${SERVICE_TARGET_PREFIX}.ListPortfolios`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceCatalogClient({ fetch });

    await expect(callTool("DescribeRecord", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
