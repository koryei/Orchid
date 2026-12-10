import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RemoveBgClient,
  SDK_ENDPOINTS,
  createClient,
  type RemoveBgResult,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RemoveBackgroundInput,
  createGetAccountTool,
  createRemoveBackgroundTool,
  findTool,
  ImproveImageInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  form: FormData | null;
}

const ACCOUNT_SAMPLE = {
  data: {
    attributes: {
      credits: { total: 200, subscription: 150, payg: 50, enterprise: 0 },
      api: { free_calls: 50, sizes: "all" },
    },
  },
};

const REMOVE_SAMPLE = {
  data: {
    result_b64: "iVBORw0KGgoAAAANSUhEUgAAAIsAAACFC",
    foreground_top: 0,
    foreground_left: 0,
    foreground_width: 100,
    foreground_height: 100,
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status: number, contentType = "application/json"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    const rawBody = init?.body;
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof rawBody === "string" ? rawBody : null,
      form: rawBody instanceof FormData ? rawBody : null,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ title: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all three remove.bg operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(["GET /account", "POST /improve", "POST /removebg"]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoints with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /account", "POST /improve", "POST /removebg"]);
    expect(findTool("remove_background")?.path).toBe("/removebg");
  });
});

describe("RemoveBgClient", () => {
  test("getAccount sends the API key header and parses credits", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "test-key" });
    const account = await client.getAccount();

    expect(account.data?.attributes?.credits?.total).toBe(200);
    expect(account.data?.attributes?.api?.free_calls).toBe(50);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("X-API-Key")).toBe("test-key");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1.0/account");
  });

  test("removeBackground posts multipart fields and returns parsed JSON", async () => {
    const mock = makeFetch([
      jsonResponse(REMOVE_SAMPLE, 200, {
        "X-Credits-Charged": "0.25",
        "X-Width": "625",
        "X-Height": "400",
        "X-Type": "person",
      }),
    ]);
    const client = new RemoveBgClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "https://example.test" });
    const result: RemoveBgResult = await client.removeBackground({
      imageUrl: "https://example.test/cat.jpg",
      size: "preview",
      format: "png",
      crop: true,
    });

    expect(result.kind).toBe("json");
    if (result.kind !== "json") return;
    expect(result.value.data?.foreground_width).toBe(100);
    expect(result.headers.creditsCharged).toBe(0.25);
    expect(result.headers.type).toBe("person");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/removebg");
    expect(call?.form).toBeInstanceOf(FormData);
    expect(call?.form?.get("image_url")).toBe("https://example.test/cat.jpg");
    expect(call?.form?.get("size")).toBe("preview");
    expect(call?.form?.get("format")).toBe("png");
    expect(call?.form?.get("crop")).toBe("true");
  });

  test("improveImage serializes a JSON body when requested", async () => {
    const mock = makeFetch([jsonResponse({ id: "fe09820b-be79-4511-8836-679583529882" })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    const response = await client.improveImage({
      imageUrl: "https://example.test/car.jpg",
      tag: "batch_1",
      contentType: "application/json",
    });

    expect(response.id).toBe("fe09820b-be79-4511-8836-679583529882");
    const call = mock.calls[0];
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(call?.body ?? "{}") as Record<string, string>;
    expect(body.image_url).toBe("https://example.test/car.jpg");
    expect(body.tag).toBe("batch_1");
  });

  test("removeBackground returns raw image bytes when the response is binary", async () => {
    const mock = makeFetch([rawResponse("binary-image-data", 200, "image/png")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    const result = await client.removeBackground({ imageFileB64: "aGVsbG8=" });

    expect(result.kind).toBe("image");
    if (result.kind !== "image") return;
    expect(result.contentType).toBe("image/png");
    expect(new TextDecoder().decode(result.bytes)).toBe("binary-image-data");
  });

  test("retries a 429 with Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ title: "Rate limit exceeded" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(ACCOUNT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const account = await client.getAccount();

    expect(account.data?.attributes?.credits?.payg).toBe(50);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ title: "unavailable" }] }, 503),
      jsonResponse({ errors: [{ title: "unavailable" }] }, 503),
      jsonResponse(ACCOUNT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const account = await client.getAccount();

    expect(account.data?.attributes?.api?.sizes).toBe("all");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ title: "Missing API Key" }] }, 403)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.getAccount()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 JSON response is malformed", async () => {
    const mock = makeFetch([rawResponse("{not json", 200)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });

    await expect(client.getAccount()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("get_account handler validates an empty input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_SAMPLE)]);
    const tool = createGetAccountTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const account = await tool.handler(parsed.data);
    expect(account.data?.attributes?.credits?.total).toBe(200);
    expect(mock.calls.length).toBe(1);
  });

  test("remove_background handler forwards validated parameters", async () => {
    const mock = makeFetch([jsonResponse(REMOVE_SAMPLE)]);
    const tool = createRemoveBackgroundTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({
      imageUrl: "https://example.test/dog.png",
      size: "full",
      typeLevel: "2",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.kind).toBe("json");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.form?.get("size")).toBe("full");
    expect(mock.calls[0]?.form?.get("type_level")).toBe("2");
  });

  test("remove_background schema rejects unknown properties", () => {
    expect(RemoveBackgroundInput.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("remove_background schema rejects an invalid size enum value", () => {
    expect(RemoveBackgroundInput.safeParse({ size: "gigantic" }).success).toBe(false);
    expect(RemoveBackgroundInput.safeParse({ size: "full" }).success).toBe(true);
  });

  test("improve_image schema rejects a non-URL image source", () => {
    expect(ImproveImageInput.safeParse({ imageUrl: "not-a-url" }).success).toBe(false);
    expect(ImproveImageInput.safeParse({ imageUrl: "https://example.test/a.jpg" }).success).toBe(true);
  });
});
