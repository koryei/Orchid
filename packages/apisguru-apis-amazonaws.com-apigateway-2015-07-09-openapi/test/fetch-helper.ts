/**
 * fetch that settles as soon as the passed AbortSignal fires, so timeout and
 * abort handling stays deterministic regardless of runtime cancel support.
 */
async function signalAwareFetch(input: URL | RequestInfo, init?: RequestInit): Promise<Response> {
  const signal = init?.signal;
  const request = globalThis.fetch(input, init);
  if (signal === undefined || signal === null) {
    return request;
  }
  return new Promise<Response>((resolve, reject) => {
    const onAbort = (): void => reject(new Error("aborted"));
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    request.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export const abortableFetch = signalAwareFetch as unknown as typeof globalThis.fetch;
