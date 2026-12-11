import { afterAll, beforeEach } from "bun:test";
import { OrchidClient, type AppServiceCertificateOrder } from "../src/client";

interface Step {
  status?: number;
  json?: unknown;
  text?: string;
  headers?: Record<string, string>;
  delayMs?: number;
  hang?: boolean;
}

interface Hit {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

function waitForAbort(signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 500);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
  });
}

/** Stateful mock HTTP server whose response changes on every request. */
export class ChaosMock {
  steps: Step[] = [];
  hits: Hit[] = [];
  private server: ReturnType<typeof Bun.serve> | undefined;

  start(): void {
    if (this.server !== undefined) {
      return;
    }
    this.server = Bun.serve({
      port: 0,
      fetch: async (request: Request): Promise<Response> => {
        const url = new URL(request.url);
        this.hits.push({
          method: request.method,
          path: url.pathname,
          query: url.search,
          authorization: request.headers.get("authorization"),
          body: await request.text(),
        });
        const next = this.steps.shift();
        const step: Step = next ?? { status: 200, json: { value: [] } };
        if (step.delayMs !== undefined) {
          await Bun.sleep(step.delayMs);
        }
        if (step.hang === true) {
          await waitForAbort(request.signal);
          return new Response("hung", { status: 504 });
        }
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          ...(step.headers ?? {}),
        };
        if (step.text !== undefined) {
          return new Response(step.text, { status: step.status ?? 200, headers });
        }
        return new Response(step.json === undefined ? null : JSON.stringify(step.json), {
          status: step.status ?? 200,
          headers,
        });
      },
    });
  }

  reset(): void {
    this.steps = [];
    this.hits = [];
  }

  get baseUrl(): string {
    if (this.server === undefined) {
      throw new Error("mock server not started");
    }
    return `http://127.0.0.1:${this.server.port}`;
  }

  client(options: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
    return new OrchidClient({ baseUrl: this.baseUrl, maxRetries: 0, baseDelayMs: 1, ...options });
  }

  async stop(): Promise<void> {
    if (this.server !== undefined) {
      await this.server.stop(true);
      this.server = undefined;
    }
  }
}

export const mock = new ChaosMock();
mock.start();

beforeEach(() => {
  mock.reset();
});

afterAll(async () => {
  await mock.stop();
});

export const SUB = "00000000-0000-0000-0000-000000000000";
export const ORDER: AppServiceCertificateOrder = { location: "westus", name: "order1" };
