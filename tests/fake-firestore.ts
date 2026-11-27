// In-memory stand-in for the server Firestore client (lib/server/firestore-admin.ts), used by
// the workflow tests. No network and no real database.
import { SERVER_TIMESTAMP, type ServerFirestore, type ServerWrite } from "../lib/server/firestore-admin";

type Doc = Record<string, unknown>;

export type FakeFirestore = ServerFirestore & {
  docs: Map<string, Doc>;
  commits: ServerWrite[][];
  /** Make the next N commits fail with ABORTED, like a concurrent change. */
  abortNextCommits: (count: number) => void;
};

export function createFakeFirestore(seed: Record<string, Doc>): FakeFirestore {
  const docs = new Map<string, Doc>(Object.entries(seed).map(([path, data]) => [path, structuredClone(data)]));
  const commits: ServerWrite[][] = [];
  let abortsLeft = 0;

  const fake = {
    docs,
    commits,
    abortNextCommits(count: number) {
      abortsLeft = count;
    },
    async getDoc(path: string) {
      const data = docs.get(path);
      return data ? { id: path.split("/").pop() ?? path, data: structuredClone(data) } : null;
    },
    async query(collectionId: string, filters: Array<{ field: string; value: unknown }>) {
      return [...docs.entries()]
        .filter(([path]) => path.startsWith(`${collectionId}/`) && path.split("/").length === 2)
        .filter(([, data]) => filters.every((filter) => data[filter.field] === filter.value))
        .map(([path, data]) => ({ id: path.split("/")[1], data: structuredClone(data) }));
    },
    async beginTransaction() {
      return "fake-transaction";
    },
    async rollback() {},
    async commit(writes: ServerWrite[]) {
      if (abortsLeft > 0) {
        abortsLeft -= 1;
        throw Object.assign(new Error("Transaction aborted"), { status: "ABORTED" });
      }

      commits.push(writes);
      const now = new Date();

      for (const write of writes) {
        if (write.mustExist && !docs.has(write.path)) {
          throw Object.assign(new Error("Document missing"), { status: "NOT_FOUND" });
        }
        if (write.mustNotExist && docs.has(write.path)) {
          throw Object.assign(new Error(`Document already exists: ${write.path}`), { status: "ALREADY_EXISTS" });
        }
      }

      // Like the real REST client: SERVER_TIMESTAMP only works on top-level fields.
      const nestedTimestamp = (value: unknown): boolean =>
        typeof value === "object" && value !== null && Object.values(value).some((inner) => inner === SERVER_TIMESTAMP || nestedTimestamp(inner));
      for (const write of writes) {
        if (Object.values(write.data).some(nestedTimestamp)) {
          throw new Error(`Unsupported Firestore value: nested SERVER_TIMESTAMP in ${write.path}`);
        }
      }

      for (const write of writes) {
        const data = Object.fromEntries(
          Object.entries(write.data).map(([key, value]) => [key, value === SERVER_TIMESTAMP ? now : value])
        );
        const next: Doc = { ...(write.merge ? docs.get(write.path) ?? {} : {}), ...data };

        for (const [field, amount] of Object.entries(write.increments ?? {})) {
          next[field] = (typeof next[field] === "number" ? (next[field] as number) : 0) + amount;
        }

        for (const [field, values] of Object.entries(write.arrayUnions ?? {})) {
          const existing = Array.isArray(next[field]) ? (next[field] as unknown[]) : [];
          next[field] = [...existing, ...values];
        }

        docs.set(write.path, next);
      }
    },
  };

  return fake as unknown as FakeFirestore;
}
