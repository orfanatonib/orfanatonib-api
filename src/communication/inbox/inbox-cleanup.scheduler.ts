import { Injectable, Optional } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { ActionBoundaryService } from "src/core/audit/services/action-boundary.service";
import { runAuditedJob } from "src/core/audit/utils/audited-job.utils";
import { InboxNotificationRepository } from "./repositories/inbox-notification.repository";
@Injectable()
export class InboxCleanupScheduler {
  constructor(
    private readonly repo: InboxNotificationRepository,
    @Optional() private readonly boundary?: ActionBoundaryService,
  ) {}
  @Cron("0 30 3 * * *", { name: "inbox-notifications-cleanup" })
  async cleanup() {
    await runAuditedJob(this.boundary, "inbox-notifications-cleanup", () =>
      this.repo.purgeExpired(),
    );
  }
}
