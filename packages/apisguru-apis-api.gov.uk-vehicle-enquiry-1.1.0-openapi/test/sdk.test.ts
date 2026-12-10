import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TEST_BASE_URL,
  VehicleEnquiryClient,
  createClient,
} from "../src/client.js";
import { GetVehicleDetailsInput, MCP_TOOLS, createGetVehicleDetailsTool, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SAMPLE_VEHICLE = {
  registrationNumber: "WN67DSO",
  taxStatus: "Untaxed",
  taxDueDate: "2017-12-25",
  motStatus: "No details held by DVLA",
  motExpiryDate: "2008-12-25",
  make: "ROVER",
  yearOfManufacture: 2004,
  engineCapacity: 1796,
  co2Emissions: 0,
  fuelType: "PETROL",
  colour: "Blue",
  typeApproval: "N1",
  wheelplan: "NON STANDARD",
  revenueWeight: 1640,
  markedForExport: true,
  euroStatus: "Euro 5",
  realDrivingEmissions: "1",
  dateOfLastV5CIssued: "2016-12-25",
  monthOfFirstRegistration: "2012-12",
  monthOfFirstDvlaRegistration: "2011-11",
  artEndDate: "2007-12-25",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ title: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /v1/vehicles", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/v1/vehicles");
    expect(endpoint?.operationId).toBe("getVehicleDetailsByRegistrationNumber");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/v1/vehicles");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_vehicle_details")?.path).toBe("/v1/vehicles");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry");
    expect(index.TEST_BASE_URL).toBe("https://uat.driver-vehicle-licensing.api.gov.uk/vehicle-enquiry");
  });
});

describe("VehicleEnquiryClient", () => {
  test("posts the registration number with the API key header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVehicleDetails({ apiKey: "secret-key", registrationNumber: "WN67DSO" });

    expect(result.registrationNumber).toBe("WN67DSO");
    expect(result.make).toBe("ROVER");

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/v1/vehicles`);
    expect(call?.headers.get("x-api-key")).toBe("secret-key");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ registrationNumber: "WN67DSO" });
  });

  test("forwards the optional X-Correlation-Id header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const client = new VehicleEnquiryClient({ fetch: mock.fetch, baseUrl: TEST_BASE_URL });
    await client.getVehicleDetails({ apiKey: "k", registrationNumber: "WN67DSO", correlationId: "corr-123" });

    const call = mock.calls[0];
    expect(call?.headers.get("X-Correlation-Id")).toBe("corr-123");
    expect(call?.url).toBe(`${TEST_BASE_URL}/v1/vehicles`);
  });

  test("parses the full vehicle payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVehicleDetails({ apiKey: "k" });

    expect(result.taxStatus).toBe("Untaxed");
    expect(result.motStatus).toBe("No details held by DVLA");
    expect(result.engineCapacity).toBe(1796);
    expect(result.co2Emissions).toBe(0);
    expect(result.markedForExport).toBe(true);
    expect(result.monthOfFirstRegistration).toBe("2012-12");
    expect(result.artEndDate).toBe("2007-12-25");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ title: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_VEHICLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getVehicleDetails({ apiKey: "k", registrationNumber: "WN67DSO" });

    expect(result.registrationNumber).toBe("WN67DSO");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ title: "unavailable" }] }, 503),
      jsonResponse({ errors: [{ title: "unavailable" }] }, 502),
      jsonResponse(SAMPLE_VEHICLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getVehicleDetails({ apiKey: "k" });

    expect(result.registrationNumber).toBe("WN67DSO");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ title: "Vehicle Not Found", status: "404" }] }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getVehicleDetails({ apiKey: "k" }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 400 bad request", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ title: "Invalid vrn number", detail: "Invalid format for field" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVehicleDetails({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVehicleDetails({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getVehicleDetails({ apiKey: "" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getVehicleDetails({ apiKey: "k", correlationId: "abc\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("joins the configured base path with the operation path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/vehicle-enquiry/" });

    await expect(client.getVehicleDetails({ apiKey: "k" })).resolves.toBeDefined();
    expect(mock.calls[0]?.url).toBe("https://example.test/vehicle-enquiry/v1/vehicles");
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(client.getVehicleDetails({ apiKey: "k" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_vehicle_details handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_VEHICLE)]);
    const tool = createGetVehicleDetailsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", registrationNumber: "WN67DSO" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.make).toBe("ROVER");
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ registrationNumber: "WN67DSO" });
  });

  test("get_vehicle_details schema rejects an empty api key", () => {
    expect(GetVehicleDetailsInput.safeParse({ apiKey: "" }).success).toBe(false);
  });

  test("get_vehicle_details schema rejects unknown properties", () => {
    expect(GetVehicleDetailsInput.safeParse({ apiKey: "k", unexpected: true }).success).toBe(false);
  });

  test("get_vehicle_details handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ title: "Vehicle Not Found" }] }, 404)]);
    const tool = createGetVehicleDetailsTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler({ apiKey: "k", registrationNumber: "AAAAAAA" })).rejects.toBeInstanceOf(ApiError);
  });
});
