import { GetUsersService } from "src/core/user/services/get-user.service";
import { ConfigService } from "@nestjs/config";
import { JwtStrategy } from "./jwt.strategy";
import { UserRole } from "../auth.types";

describe("JwtStrategy", () => {
  const configService = {
    getOrThrow: jest.fn().mockReturnValue("jwt-secret"),
  } as unknown as ConfigService;

  const users = { hasActiveAccount: jest.fn().mockResolvedValue(true) };
  const strategy = new JwtStrategy(
    configService,
    users as unknown as GetUsersService,
  );

  it("rejects an inactive account or a role no longer held", async () => {
    users.hasActiveAccount.mockResolvedValueOnce(false);
    await expect(
      strategy.validate({ sub: "u", role: UserRole.LEADER }),
    ).rejects.toThrow("User not authenticated");
    expect(users.hasActiveAccount).toHaveBeenCalledWith("u", UserRole.LEADER);
  });

  it("maps the token claims to the shape the controllers read", async () => {
    expect(
      await strategy.validate({
        sub: "user-id",
        email: "maria@orfanatonib.test",
        role: UserRole.ADMIN,
      }),
    ).toEqual({
      userId: "user-id",
      email: "maria@orfanatonib.test",
      role: UserRole.ADMIN,
    });
  });

  it("exposes the id as userId, not as id", async () => {
    const user = await strategy.validate({
      sub: "user-id",
      role: UserRole.MEMBER,
    });

    expect(user.userId).toBe("user-id");
    expect(user).not.toHaveProperty("id");
  });

  it("still authenticates a token with no role, warning about it", async () => {
    const warn = jest
      .spyOn(
        (strategy as unknown as { logger: { warn: (m: string) => void } })
          .logger,
        "warn",
      )
      .mockImplementation(() => undefined);

    expect(await strategy.validate({ sub: "user-id" })).toMatchObject({
      userId: "user-id",
      role: undefined,
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Missing role in JWT payload"),
    );

    warn.mockRestore();
  });
});
