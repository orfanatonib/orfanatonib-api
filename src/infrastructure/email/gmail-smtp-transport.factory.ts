import { Injectable } from "@nestjs/common";
import * as nodemailer from "nodemailer";
import { GmailSmtpTransportOptions, SmtpTransport } from "./email.types";

@Injectable()
export class GmailSmtpTransportFactory {
  create(options: GmailSmtpTransportOptions): SmtpTransport {
    // Never forward credentials to the local test receiver.
    if (
      process.env.ENVIRONMENT === "local" &&
      process.env.LOCAL_SMTP_SINK === "true"
    ) {
      return nodemailer.createTransport({
        host: "127.0.0.1",
        port: 1025,
        secure: false,
        ignoreTLS: true,
        connectionTimeout: options.connectionTimeout,
        greetingTimeout: options.greetingTimeout,
        socketTimeout: options.socketTimeout,
      });
    }
    return nodemailer.createTransport(options);
  }
}
