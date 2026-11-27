// Transient network failures to Google/Razorpay: retried for reads, never for writes,
// and reported as a clear 503 instead of a generic 500.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { errorResponse } from "../lib/server/api-helpers";
import { ServerNetworkError, fetchWithRetry } from "../lib/server/firestore-admin";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function flakyFetch(failures: number) {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    if (calls <= failures) {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } });
    }
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  return () => calls;
}

describe("fetchWithRetry", () => {
  it("retries a read after a dropped connection (the old 'fetch failed' 500)", async () => {
    const calls = flakyFetch(2);
    const response = await fetchWithRetry("https://firestore.googleapis.com/x", {}, { retry: true });
    assert.equal(response.status, 200);
    assert.equal(calls(), 3);
  });

  it("gives up after 3 attempts with a ServerNetworkError", async () => {
    flakyFetch(5);
    await assert.rejects(fetchWithRetry("https://firestore.googleapis.com/x", {}, { retry: true }), (error: unknown) => {
      assert.ok(error instanceof ServerNetworkError);
      assert.equal(error.mayHaveApplied, false);
      return true;
    });
  });

  it("never retries a write (no duplicate orders) and flags it as possibly applied", async () => {
    const calls = flakyFetch(1);
    await assert.rejects(fetchWithRetry("https://firestore.googleapis.com/x:commit", { method: "POST" }, { retry: false }), (error: unknown) => {
      assert.ok(error instanceof ServerNetworkError);
      assert.equal(error.mayHaveApplied, true);
      return true;
    });
    assert.equal(calls(), 1);
  });
});

describe("errorResponse for network errors", () => {
  it("returns 503 with a retry message for failed reads", async () => {
    const response = errorResponse(new ServerNetworkError("x"), "test");
    assert.equal(response.status, 503);
    assert.match(String((await response.json()).error), /try again/i);
  });

  it("tells the customer to check My Orders when a save may have gone through", async () => {
    const response = errorResponse(new ServerNetworkError("x", true), "test");
    assert.equal(response.status, 503);
    assert.match(String((await response.json()).error), /My Orders/);
  });
});
