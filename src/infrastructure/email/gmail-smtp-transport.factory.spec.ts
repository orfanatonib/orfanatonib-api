import * as nodemailer from "nodemailer";
import { GMAIL_SMTP_CONFIG } from "./email.constants";
import { GmailSmtpTransportFactory } from "./gmail-smtp-transport.factory";

describe("GmailSmtpTransportFactory", () => {
  it("creates a Nodemailer transport without opening a network connection", () => {
    const factory = new GmailSmtpTransportFactory();

    const transport = factory.create({
      host: GMAIL_SMTP_CONFIG.HOST,
      port: GMAIL_SMTP_CONFIG.PORT,
      secure: GMAIL_SMTP_CONFIG.SECURE,
      auth: {
        user: "sender@gmail.com",
        pass: "test-app-password",
      },
      connectionTimeout: GMAIL_SMTP_CONFIG.CONNECTION_TIMEOUT_MS,
      greetingTimeout: GMAIL_SMTP_CONFIG.GREETING_TIMEOUT_MS,
      socketTimeout: GMAIL_SMTP_CONFIG.SOCKET_TIMEOUT_MS,
    });

    expect(typeof transport.sendMail).toBe("function");
  });
});

describe("local SMTP receiver", () => {
  const initial = process.env;
  afterEach(() => {
    process.env = initial;
    jest.restoreAllMocks();
  });
  it.each([
    ["local", "true", true],
    ["local", "false", false],
    ["production", "true", false],
  ] as const)("environment %s with sink %s", (environment, enabled, local) => {
    process.env = {
      ...initial,
      ENVIRONMENT: environment,
      LOCAL_SMTP_SINK: enabled,
    };
    const spy = jest.spyOn(nodemailer, "createTransport");
    const options = {
      host: GMAIL_SMTP_CONFIG.HOST,
      port: GMAIL_SMTP_CONFIG.PORT,
      secure: true,
      auth: { user: "sample", pass: "sample" },
      connectionTimeout: 1000,
      greetingTimeout: 1000,
      socketTimeout: 1000,
    };
    new GmailSmtpTransportFactory().create(options);
    expect(spy).toHaveBeenCalledWith(
      local
        ? {
            host: "127.0.0.1",
            port: 1025,
            secure: false,
            ignoreTLS: true,
            connectionTimeout: 1000,
            greetingTimeout: 1000,
            socketTimeout: 1000,
          }
        : options,
    );
  });
});
