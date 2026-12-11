import { describe, expect, test } from "bun:test";
import { AccountServiceClient } from "../src/client";
import { BASE, captureError, hang, json, mockFetch } from "./helpers";

describe("stateful mock server", () => {
  test("behaviour changes per request: 429, 502, 503, 504 then success", async () => {
    const statuses = [429, 502, 503, 504];
    const { fetch, calls } = mockFetch((_call, index) => {
      const status = statuses[index];
      if (status === undefined) {
        return json({ resultCode: "Success" });
      }
      const headers: Record<string, string> = status === 429 ? { "Retry-After": "0" } : {};
      return json({ resultCode: "Failed", attempt: index }, status, headers);
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 4 });

    const res = await client.updateAccountHolder({ accountHolderCode: "AH1" });

    expect(res.resultCode).toBe("Success");
    expect(calls).toHaveLength(5);
  });

  test("a stateful counter flips the response after the retry threshold", async () => {
    let count = 0;
    const { fetch } = mockFetch(() => {
      count += 1;
      return count < 3 ? json({ resultCode: "Failed" }, 503) : json({ resultCode: "Success", count });
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 2 });
    const res = await client.uploadDocument({ documentDetail: {}, documentContent: "dGVzdA==" });
    expect(res.count).toBe(3);
  });

  test("a hanging endpoint times out while a healthy one still answers", async () => {
    const { fetch } = mockFetch((call) =>
      call.url.endsWith("/getTaxForm") ? hang(call) : json({ resultCode: "Success" })
    );
    const client = new AccountServiceClient({ fetch, timeoutMs: 10, maxRetries: 0 });

    await captureError(() => client.getTaxForm({ accountHolderCode: "AH1" }));
    const healthy = await client.getAccountHolder({ accountHolderCode: "AH1" });
    expect(healthy.resultCode).toBe("Success");
  });

  test("malformed JSON on an error status keeps the raw body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>gateway</html>", { status: 502 }));
    const client = new AccountServiceClient({ fetch, maxRetries: 0 });
    const error = await captureError(() => client.closeAccount({ accountCode: "AC1" }));
    expect((error as { status?: number }).status).toBe(502);
    expect((error as { body?: unknown }).body).toBe("<html>gateway</html>");
  });

  test("empty 204 is treated as success with no body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AccountServiceClient({ fetch });
    expect(await client.deleteShareholders({ accountHolderCode: "AH1" })).toBeUndefined();
  });

  test("requests carry the configured base path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccountServiceClient({ fetch, baseUrl: `${BASE}/` });
    await client.getUploadedDocuments({ accountHolderCode: "AH1" });
    expect(calls[0]?.url).toBe(`${BASE}/getUploadedDocuments`);
  });
});
