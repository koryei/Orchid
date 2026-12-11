/** Small async helpers shared by the chaos suites. */

/** Await a promise expected to reject and return the rejection as an Error. */
export async function captureError(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  throw new Error("expected the promise to reject");
}
