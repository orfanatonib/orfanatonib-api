import { CreateInboxNotificationService } from "src/communication/inbox/services/create-inbox-notification.service";
import { InboxNotificationType as NoticeType } from "src/communication/inbox/enums/inbox-notification-type.enum";
import { domainNotice } from "src/communication/inbox/utils/domain-notice";
import { Optional, Injectable, Logger } from "@nestjs/common";
import { SiteFeedbackEntity } from "../entity/site-feedback.entity";
import { SiteFeedbackRepository } from "../repository/site-feedback.repository";
import { CreateSiteFeedbackDto } from "../dto/create-site-feedback.dto";
import { NotificationService } from "../../notification/services/notification.service";
import { GetUsersService } from "src/core/user/services/get-user.service";

@Injectable()
export class CreateSiteFeedbackService {
  private readonly logger = new Logger(CreateSiteFeedbackService.name);

  constructor(
    private readonly siteFeedbackRepo: SiteFeedbackRepository,
    private readonly notificationService: NotificationService,
    private readonly getUsersService: GetUsersService,
    @Optional() private readonly inbox?: CreateInboxNotificationService,
  ) {}

  async execute(
    dto: CreateSiteFeedbackDto,
    actorId?: string | null,
  ): Promise<SiteFeedbackEntity> {
    const feedback = this.siteFeedbackRepo.create(dto);
    const saved = await this.siteFeedbackRepo.save(feedback);

    await this.inbox?.notifyAdmins(
      domainNotice(NoticeType.FEEDBACK_RECEIVED, saved.id, actorId),
    );
    void this.notifyAdmins(saved);

    return saved;
  }

  private async notifyAdmins(feedback: SiteFeedbackEntity): Promise<void> {
    try {
      const adminEmails = await this.getUsersService.findAdminEmails();
      if (adminEmails.length === 0) return;

      await this.notificationService.sendFeedbackNotification(
        {
          name: feedback.name,
          email: feedback.email,
          rating: feedback.rating,
          comment: feedback.comment,
        },
        adminEmails,
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to notify admins about site feedback: ${reason}`,
      );
    }
  }
}
