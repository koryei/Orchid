import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  PULL_DOC_PATH,
  PULL_URI_PATH,
  SDK_ENDPOINTS,
  createClient,
  serializePullDocRequest,
  serializePullUriRequest,
  type FetchLike,
  type PullDocRequest,
  type PullUriRequest,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const ENVELOPE = { ver: "3.0", ts: "2024-01-01T00:00:00Z", txn: TXN_ID, orgId: "org-1", format: "xml" };

const DOC_REQUEST: PullDocRequest = {
  ...ENVELOPE,
  DocDetails: {
    URI: "in.gov.kerala.edistrict-INCER-123456",
    DigiLockerId: "123e4567-e89b-12d3-a456-426655440000",
    UID: "123456789012",
    FullName: "Sunil Kumar",
    DOB: "31-12-1990",
  },
};

const URI_REQUEST: PullUriRequest = {
  ...ENVELOPE,
  DocDetails: {
    DocType: "INCER",
    DigiLockerId: "123e4567-e89b-12d3-a456-426655440000",
    UID: "123443211122",
    FullName: "Sunil",
    DOB: "09-08-1989",
    Photo: "",
    UDF1: "1333",
    UDF2: "2016",
    UDF3: "",
    UDFn: "",
  },
};

const DOC_RESPONSE =
  '<PullDocResponse ResponseStatus="{Status;ts;txn}"><DocDetails><DocContent>UERG</DocContent><DataContent>eG1s</DataContent></DocDetails></PullDocResponse>';
const URI_RESPONSE =
  '<PullURIResponse ResponseStatus="{Status;ts;txn}"><DocDetails><URI>in.gov.dept.state-INCER-1234567</URI></DocDetails></PullURIResponse>';

const DOC_URL = new OrchidClient().buildUrl(PULL_DOC_PATH).toString();
const URI_URL = new OrchidClient().buildUrl(PULL_URI_PATH).toString();

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function xml(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml", ...headers } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `POST ${PULL_DOC_PATH}`,
      `POST ${PULL_URI_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(PULL_DOC_PATH).toBe("/Your Pull DOC Request API Path");
    expect(PULL_URI_PATH).toBe("/Your Pull URI Request API Path");
  });
});

describe("XML serialization", () => {
  test("serializes the Pull Doc envelope with attributes and nested details", () => {
    const body = serializePullDocRequest(DOC_REQUEST);
    expect(body.startsWith(`<PullDocRequest ver="3.0" ts="2024-01-01T00:00:00Z" txn="${TXN_ID}"`)).toBe(true);
    expect(body).toContain('orgId="org-1" format="xml"');
    expect(body).toContain(`<URI>${DOC_REQUEST.DocDetails.URI}</URI>`);
    expect(body).toContain("<UID>123456789012</UID>");
    expect(body.endsWith("</DocDetails></PullDocRequest>")).toBe(true);
  });

  test("serializes the Pull URI envelope and escapes XML metacharacters", () => {
    const body = serializePullUriRequest({
      ...URI_REQUEST,
      DocDetails: { ...URI_REQUEST.DocDetails, FullName: 'A & B <"C">' },
    });
    expect(body.startsWith("<PullURIRequest ")).toBe(true);
    expect(body).toContain("<FullName>A &amp; B &lt;&quot;C&quot;&gt;</FullName>");
    expect(body).toContain("<DocType>INCER</DocType>");
  });
});

describe("OrchidClient", () => {
  test("pullDoc posts the XML body with hmac and content-type headers", async () => {
    const { fetch, calls } = mockFetch(() => xml(DOC_RESPONSE));
    const client = new OrchidClient({ fetch, hmac: "sig==" });
    const result = await client.pullDoc(DOC_REQUEST);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(DOC_URL);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("x-digilocker-hmac")).toBe("sig==");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/xml");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
    expect(calls[0]?.body).toBe(serializePullDocRequest(DOC_REQUEST));
    expect(result.status).toBe(200);
    expect(result.contentType).toBe("application/xml");
    expect(result.body).toBe(DOC_RESPONSE);
  });

  test("pullUri omits the hmac header when no hmac was configured", async () => {
    const { fetch, calls } = mockFetch(() => xml(URI_RESPONSE));
    const client = createClient({ fetch });
    const result = await client.pullUri(URI_REQUEST);
    expect(calls[0]?.headers.get("x-digilocker-hmac")).toBeNull();
    expect(calls[0]?.url).toBe(URI_URL);
    expect(calls[0]?.body).toBe(serializePullUriRequest(URI_REQUEST));
    expect(result.body).toBe(URI_RESPONSE);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? xml("slow down", 429, { "Retry-After": "0" }) : xml(DOC_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.pullDoc(DOC_REQUEST);
    expect(calls).toHaveLength(2);
    expect(result.body).toBe(DOC_RESPONSE);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => xml("service unavailable", 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.pullUri(URI_REQUEST).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("service unavailable");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => xml("unauthorized", 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.pullDoc(DOC_REQUEST).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => xml(DOC_RESPONSE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.pullDoc(DOC_REQUEST)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts the request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.pullDoc(DOC_REQUEST, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and foreign origins", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(PULL_DOC_PATH)).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/v3/" });
    const url = client.buildUrl("docs", { txn: TXN_ID, empty: "" });
    expect(url.toString()).toBe(`https://example.test/v3/docs?txn=${TXN_ID}`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `POST ${PULL_DOC_PATH}`,
      `POST ${PULL_URI_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const [docTool, uriTool] = MCP_TOOLS;
    expect(docTool?.inputSchema.safeParse(DOC_REQUEST).success).toBe(true);
    expect(docTool?.inputSchema.safeParse({ ...DOC_REQUEST, unexpected: true }).success).toBe(false);
    expect(docTool?.inputSchema.safeParse({ ...DOC_REQUEST, txn: "" }).success).toBe(false);
    expect(uriTool?.inputSchema.safeParse(URI_REQUEST).success).toBe(true);
    expect(
      uriTool?.inputSchema.safeParse({ ...URI_REQUEST, DocDetails: { ...URI_REQUEST.DocDetails, DocType: "" } })
        .success
    ).toBe(false);
  });

  test("pull_doc handler executes the SDK call and returns the XML payload", async () => {
    const { fetch, calls } = mockFetch(() => xml(DOC_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pull_doc");
    if (!tool) {
      throw new Error("pull_doc tool missing");
    }
    const result = await tool.handler(DOC_REQUEST);
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
      status: number;
      contentType: string;
      body: string;
    };
    expect(payload.status).toBe(200);
    expect(payload.contentType).toBe("application/xml");
    expect(payload.body).toBe(DOC_RESPONSE);
    expect(calls).toHaveLength(1);
  });

  test("handler reports schema violations and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => xml("bad request", 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalidFormat = await server.callTool("pull_uri", { ...URI_REQUEST, format: "" });
    const invalidExtra = await server.callTool("pull_uri", { ...URI_REQUEST, extra: 1 });
    const failure = await server.callTool("pull_uri", URI_REQUEST);
    expect(invalidFormat.isError).toBe(true);
    expect(invalidExtra.isError).toBe(true);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => xml(DOC_RESPONSE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-apisetu.gov.in-issuer-3.0.0-openapi");
    expect(server.version).toBe("3.0.0");
  });
});
