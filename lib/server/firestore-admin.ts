import "server-only";
import crypto from "node:crypto";

// Minimal privileged Firestore client for API routes, using the service account in
// FIREBASE_ADMIN_* (server-only env vars) and the Firestore REST API. No extra packages.
// Requests made with this token bypass security rules, so only trusted server code may use it.

type ServiceAccount = { projectId: string; clientEmail: string; privateKey: string };

export class ServerConfigError extends Error {}

/**
 * The server could not reach Google (DNS/TLS/connection drop/timeout). `mayHaveApplied` is true
 * for writes, where the request may have reached Firestore before the connection dropped.
 */
export class ServerNetworkError extends Error {
  constructor(
    message: string,
    readonly mayHaveApplied = false
  ) {
    super(message);
  }
}

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * fetch() to Google/Razorpay APIs with a timeout. Read-only requests are retried twice on network
 * failures ("TypeError: fetch failed"), which otherwise surfaced as random HTTP 500s. Writes
 * (`retry: false`) are never retried, so a dropped connection cannot create a duplicate order.
 */
export async function fetchWithRetry(url: string, init: RequestInit, options: { retry: boolean }): Promise<Response> {
  const attempts = options.retry ? 3 : 1;

  for (let attempt = 1; ; attempt += 1) {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (error) {
      const cause = (error as Error & { cause?: { code?: string } }).cause?.code ?? (error as Error).name;
      if (attempt >= attempts) {
        throw new ServerNetworkError(`Network error reaching ${new URL(url).host} (${cause}).`, !options.retry);
      }
      console.warn(`[server] network error reaching ${new URL(url).host} (${cause}); retrying (${attempt}/${attempts - 1})`);
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }
}

function readServiceAccount(): ServiceAccount {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const rawKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

  if (!projectId || !clientEmail || !rawKey) {
    throw new ServerConfigError("Server is missing FIREBASE_ADMIN_* configuration.");
  }

  return { projectId, clientEmail, privateKey: rawKey.replace(/\\n/g, "\n") };
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.expiresAt - 60_000 > Date.now()) {
    return cachedToken.value;
  }

  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: account.clientEmail,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(unsigned), account.privateKey).toString("base64url");

  const response = await fetchWithRetry(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: `${unsigned}.${signature}`,
      }),
      cache: "no-store",
    },
    { retry: true }
  );
  const data = (await response.json()) as { access_token?: string; expires_in?: number };

  if (!response.ok || !data.access_token) {
    throw new ServerConfigError("Could not authenticate the server with Firebase.");
  }

  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return data.access_token;
}

// ---- Value encoding --------------------------------------------------------------------

export type FirestoreValue = Record<string, unknown>;

/** Marker for server-side timestamps in writes. */
export const SERVER_TIMESTAMP = Symbol("serverTimestamp");

export function encodeValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (typeof value === "string") return { stringValue: value };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  if (typeof value === "object") return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } };
  throw new Error(`Unsupported Firestore value: ${String(value)}`);
}

function encodeFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== SERVER_TIMESTAMP) {
      fields[key] = encodeValue(value);
    }
  }
  return fields;
}

export function decodeValue(value: FirestoreValue | undefined): unknown {
  if (!value) return undefined;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("timestampValue" in value) return new Date(String(value.timestampValue));
  if ("arrayValue" in value) {
    const values = (value.arrayValue as { values?: FirestoreValue[] } | undefined)?.values ?? [];
    return values.map(decodeValue);
  }
  if ("mapValue" in value) {
    return decodeFields((value.mapValue as { fields?: Record<string, FirestoreValue> } | undefined)?.fields);
  }
  return undefined;
}

export function decodeFields(fields: Record<string, FirestoreValue> | undefined): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    data[key] = decodeValue(value);
  }
  return data;
}

// ---- Client ----------------------------------------------------------------------------

export type ServerDoc = { id: string; data: Record<string, unknown> };

export type ServerWrite =
  | {
      kind: "set";
      path: string;
      data: Record<string, unknown>;
      /** Only write the listed data fields, leaving others untouched (like set with merge). */
      merge?: boolean;
      /** Fail the whole commit unless the document does not exist yet. */
      mustNotExist?: boolean;
      /** Fail the whole commit unless the document already exists (update only). */
      mustExist?: boolean;
      increments?: Record<string, number>;
      /** Append values to array fields, like arrayUnion() in the client SDK. */
      arrayUnions?: Record<string, unknown[]>;
    };

export type QueryFilter = { field: string; op: "EQUAL"; value: unknown };

export async function getServerFirestore() {
  const account = readServiceAccount();
  const base = `https://firestore.googleapis.com/v1/projects/${account.projectId}/databases/(default)/documents`;
  const docName = (path: string) => `projects/${account.projectId}/databases/(default)/documents/${path}`;

  const call = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
    const token = await getAccessToken(account);
    const response = await fetchWithRetry(
      url,
      {
        ...init,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
        cache: "no-store",
      },
      // Everything except commit only reads (or opens/closes a transaction), so it is safe to retry.
      { retry: !url.endsWith(":commit") }
    );
    const body = (await response.json().catch(() => ({}))) as T & { error?: { status?: string; message?: string } };

    if (!response.ok) {
      const error = new Error(body.error?.message ?? `Firestore request failed (${response.status}).`);
      (error as Error & { status?: string }).status = body.error?.status;
      throw error;
    }

    return body;
  };

  return {
    async getDoc(path: string, transaction?: string): Promise<ServerDoc | null> {
      try {
        const url = `${base}/${path}${transaction ? `?transaction=${encodeURIComponent(transaction)}` : ""}`;
        const doc = await call<{ name: string; fields?: Record<string, FirestoreValue> }>(url);
        return { id: doc.name.split("/").pop() ?? "", data: decodeFields(doc.fields) };
      } catch (error) {
        if ((error as Error & { status?: string }).status === "NOT_FOUND") {
          return null;
        }
        throw error;
      }
    },

    async query(collectionId: string, filters: QueryFilter[], limit = 50): Promise<ServerDoc[]> {
      const where =
        filters.length === 0
          ? undefined
          : filters.length === 1
            ? { fieldFilter: { field: { fieldPath: filters[0].field }, op: filters[0].op, value: encodeValue(filters[0].value) } }
            : {
                compositeFilter: {
                  op: "AND",
                  filters: filters.map((filter) => ({
                    fieldFilter: { field: { fieldPath: filter.field }, op: filter.op, value: encodeValue(filter.value) },
                  })),
                },
              };

      const rows = await call<Array<{ document?: { name: string; fields?: Record<string, FirestoreValue> } }>>(`${base}:runQuery`, {
        method: "POST",
        body: JSON.stringify({ structuredQuery: { from: [{ collectionId }], ...(where ? { where } : {}), limit } }),
      });

      return rows
        .filter((row) => row.document)
        .map((row) => ({ id: row.document!.name.split("/").pop() ?? "", data: decodeFields(row.document!.fields) }));
    },

    async beginTransaction(): Promise<string> {
      const result = await call<{ transaction: string }>(`${base}:beginTransaction`, {
        method: "POST",
        body: JSON.stringify({ options: { readWrite: {} } }),
      });
      return result.transaction;
    },

    async rollback(transaction: string): Promise<void> {
      await call(`${base}:rollback`, { method: "POST", body: JSON.stringify({ transaction }) }).catch(() => undefined);
    },

    /** Atomically applies the writes; with a transaction id, fails if any document read in it changed. */
    async commit(writes: ServerWrite[], transaction?: string): Promise<void> {
      const encoded = writes.map((write) => {
        const timestampFields = Object.entries(write.data)
          .filter(([, value]) => value === SERVER_TIMESTAMP)
          .map(([field]) => field);
        const fieldTransforms = [
          ...timestampFields.map((fieldPath) => ({ fieldPath, setToServerValue: "REQUEST_TIME" })),
          ...Object.entries(write.increments ?? {}).map(([fieldPath, amount]) => ({ fieldPath, increment: encodeValue(amount) })),
          ...Object.entries(write.arrayUnions ?? {}).map(([fieldPath, values]) => ({
            fieldPath,
            appendMissingElements: { values: values.map(encodeValue) },
          })),
        ];
        const dataFields = Object.keys(write.data).filter((field) => write.data[field] !== SERVER_TIMESTAMP);

        return {
          update: { name: docName(write.path), fields: encodeFields(write.data) },
          ...(write.merge ? { updateMask: { fieldPaths: dataFields } } : {}),
          ...(write.mustNotExist ? { currentDocument: { exists: false } } : {}),
          ...(write.mustExist ? { currentDocument: { exists: true } } : {}),
          ...(fieldTransforms.length > 0 ? { updateTransforms: fieldTransforms } : {}),
        };
      });

      await call(`${base}:commit`, {
        method: "POST",
        body: JSON.stringify({ writes: encoded, ...(transaction ? { transaction } : {}) }),
      });
    },
  };
}

export type ServerFirestore = Awaited<ReturnType<typeof getServerFirestore>>;

/**
 * Verifies a Firebase Auth ID token (sent by the signed-in customer) with Firebase and returns
 * the account. Invalid or expired tokens are rejected by Firebase itself.
 */
export async function verifyCustomerIdToken(idToken: string): Promise<{ uid: string; phoneNumber: string | null } | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

  if (!apiKey) {
    throw new ServerConfigError("Server is missing NEXT_PUBLIC_FIREBASE_API_KEY.");
  }

  if (!idToken || idToken.length > 4096) {
    return null;
  }

  const response = await fetchWithRetry(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    },
    { retry: true }
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as { users?: Array<{ localId: string; phoneNumber?: string; disabled?: boolean }> };
  const user = data.users?.[0];

  if (!user || user.disabled) {
    return null;
  }

  return { uid: user.localId, phoneNumber: user.phoneNumber ?? null };
}
