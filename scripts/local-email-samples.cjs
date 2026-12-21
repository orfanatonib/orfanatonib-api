// Local integration fixture. Run from the API root after compiling the API.
const { resolve } = require("node:path");
const { NestFactory } = require("@nestjs/core");
const env = require("dotenv").parse(
  require("node:fs").readFileSync("env/local.env"),
);
const recipient = process.argv[2];
if (
  env.ENVIRONMENT !== "local" ||
  env.LOCAL_SMTP_SINK !== "true" ||
  env.AI_PROVIDER_MODE !== "fake" ||
  !["localhost", "127.0.0.1"].includes(env.DB_HOST) ||
  !/^e2e-[a-z0-9-]+@orfanatonib\.test$/.test(recipient)
)
  throw Error("Local fixtures only");
Object.assign(process.env, env);
const load = (name) => require(resolve("dist/src", name));
const { AppModule } = load("app.module");
const { EmailDispatchService } = load(
  "communication/notification/services/email-dispatch.service",
);
const { EMAIL_PREVIEW_SAMPLES } = load(
  "communication/notification/preview/email-preview.samples",
);
async function main() {
  // No listen/init: the running API owns the outbox cron.
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const dispatcher = app.get(EmailDispatchService);
    for (const [key, sample] of Object.entries(EMAIL_PREVIEW_SAMPLES)) {
      await dispatcher.dispatch(key, sample, [recipient]);
    }
  } finally {
    await app.close();
  }
}
main().catch((error) => {
  process.stderr.write(error.name + " while dispatching local samples\n");
  process.exitCode = 1;
});
