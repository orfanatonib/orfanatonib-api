import { STUDIO_QUEUE_PREFIX } from "../../../content/studio/queue/bullmq-ai-job-queue";
import { FEATURE_FLAGS_INVALIDATION_CHANNEL } from "../../../core/feature-flags/constants";
import { AI_QUEUE } from "./constants";
import { redisNamespace } from "./namespace.utils";

const namespace = (values: Record<string, string> = {}): string =>
  redisNamespace((key) => values[key]);

describe("Redis application isolation", () => {
  it("separates production, staging and local keys", () => {
    expect(namespace()).toBe("orfanato:local");
    expect(namespace({ ENVIRONMENT: "production" })).toBe("orfanato:prod");
    expect(namespace({ ENVIRONMENT: "staging" })).toBe("orfanato:staging");
  });
  it.each([
    "clubinho",
    "bull",
    "orfanato-nib-prod",
    "orfanato:staging",
    "orfanato:prod:*",
  ])("rejects a foreign or ambiguous deployed namespace: %s", (prefix) => {
    expect(() =>
      namespace({ ENVIRONMENT: "prod", AI_QUEUE_PREFIX: prefix }),
    ).toThrow();
  });
  it("permits only local subnamespaces for isolated test runs", () => {
    expect(namespace({ AI_QUEUE_PREFIX: "orfanato:local:run1" })).toBe(
      "orfanato:local:run1",
    );
    expect(() => namespace({ AI_QUEUE_PREFIX: "clubinho" })).toThrow();
  });
  it('starts every Redis key root, default prefix and channel with "orfanato:"', () => {
    const roots = [
      namespace(),
      namespace({ ENVIRONMENT: "production" }),
      AI_QUEUE.prefix,
      STUDIO_QUEUE_PREFIX,
      FEATURE_FLAGS_INVALIDATION_CHANNEL,
    ];
    for (const root of roots) expect(root.startsWith("orfanato:")).toBe(true);
  });
});
