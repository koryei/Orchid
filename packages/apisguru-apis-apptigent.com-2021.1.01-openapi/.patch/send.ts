  private async send(path: string, payload: Payload, options: RequestOptions): Promise<Response> {
    const url = this.buildUrl(path);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted === true) {
        throw new Error("Aborted");
      }
      const controller = new AbortController();
      const timer =
        this.timeoutMs > 0 ? setTimeout(() => controller.abort(), this.timeoutMs) : null;
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.clientId !== undefined) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.clientId));
        }
        if (this.auth !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(await this.accessToken())}`);
        }
        headers.set("Accept", "application/json, */*");
        const init: RequestInit = { method: "POST", headers, signal: controller.signal };
        if (payload.form !== undefined) {
          init.body = payload.form;
        } else if (payload.json !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload.json);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const detail = parseLoose(await response.text());
        const error = new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, detail);
        if (response.status === 401 && this.auth !== undefined) {
          this.invalidateToken();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          lastError = error;
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw error;
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted === true) {
          throw new Error("Aborted");
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        throw error;
      } finally {
        if (timer !== null) {
          clearTimeout(timer);
        }
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: POST ${path}`);
  }

