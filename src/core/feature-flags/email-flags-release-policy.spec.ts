import {
  DEFAULT_FEATURE_FLAGS,
  EMAIL_FLAGS_ENABLED_BY_DEFAULT,
} from "./constants";

/** Política do lançamento: todas as flags de e-mail nascem desligadas, exceto a recuperação de senha (+ a mestra). */
describe("política de e-mail do lançamento", () => {
  const emailFlags = DEFAULT_FEATURE_FLAGS.filter((flag) =>
    flag.key.startsWith("email_"),
  );

  it("existem flags de e-mail no catálogo", () => {
    expect(emailFlags.length).toBeGreaterThan(10);
  });

  it("só a chave-mestra e a recuperação de senha nascem ligadas", () => {
    const ligadas = emailFlags.filter((flag) => flag.enabled).map((f) => f.key);
    expect(ligadas.sort()).toEqual(["email_delivery", "email_password_reset"]);
    expect([...EMAIL_FLAGS_ENABLED_BY_DEFAULT].sort()).toEqual(ligadas);
  });

  it("todas as demais nascem desligadas", () => {
    for (const flag of emailFlags) {
      if (!EMAIL_FLAGS_ENABLED_BY_DEFAULT.includes(flag.key)) {
        expect(flag.enabled).toBe(false);
      }
    }
  });
});
