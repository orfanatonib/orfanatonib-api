import { retryDeadlock } from "./utils";
import { CELEBRATION_MAX_ATTEMPTS } from "./constants";

describe("retryDeadlock", () => {
  const deadlock = { code: "ER_LOCK_DEADLOCK" };
  it("repete a escrita revertida", async () => {
    const write = jest
      .fn<Promise<number>, []>()
      .mockRejectedValueOnce(deadlock)
      .mockResolvedValue(1);
    await expect(retryDeadlock(write)).resolves.toBe(1);
    expect(write).toHaveBeenCalledTimes(2);
  });
  it.each([
    [deadlock, CELEBRATION_MAX_ATTEMPTS],
    [{ code: "ER_DUP_ENTRY" }, 1],
  ] as const)("propaga %j após %i tentativas", async (error, count) => {
    const write = jest.fn<Promise<number>, []>().mockRejectedValue(error);
    await expect(retryDeadlock(write)).rejects.toBe(error);
    expect(write).toHaveBeenCalledTimes(count);
  });
});
