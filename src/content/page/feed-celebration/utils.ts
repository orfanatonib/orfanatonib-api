import {
  CELEBRATION_MAX_ATTEMPTS,
  MYSQL_DUPLICATE_ENTRY_CODE,
} from "./constants";

/** `true` quando o erro do driver é violação de índice único (corrida benigna). */
export const isDuplicateEntryError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as {
    code?: unknown;
    driverError?: { code?: unknown };
  };
  return (
    candidate.code === MYSQL_DUPLICATE_ENTRY_CODE ||
    candidate.driverError?.code === MYSQL_DUPLICATE_ENTRY_CODE
  );
};

/** Apenas para uma escrita autônoma que o InnoDB já reverteu. */
export async function retryDeadlock<T>(write: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write();
    } catch (error: unknown) {
      if (
        attempt >= CELEBRATION_MAX_ATTEMPTS ||
        typeof error !== "object" ||
        error === null ||
        !("code" in error) ||
        error.code !== "ER_LOCK_DEADLOCK"
      )
        throw error;
      await new Promise((resolve) =>
        setTimeout(resolve, attempt * (5 + Math.random() * 10)),
      );
    }
  }
}
