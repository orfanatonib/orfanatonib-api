import { Injectable } from "@nestjs/common";
import { ResourceNotFoundException } from "src/common/exceptions";
import { INBOX_NOT_FOUND_MESSAGE } from "../constants/inbox-notification.constants";
import { InboxNotificationRepository } from "../repositories/inbox-notification.repository";
import { InboxDeleteResponseDto } from "../dto/bulk-inbox-notifications.dto";
import { InboxSummaryResponseDto } from "../dto/inbox-notification-response.dto";
@Injectable()
export class DeleteInboxNotificationService {
  constructor(private readonly repo: InboxNotificationRepository) {}
  async remove(
    recipientId: string,
    ids?: string[],
    single = false,
  ): Promise<InboxDeleteResponseDto> {
    const deletedCount = await this.repo.remove(recipientId, ids);
    if (single && !deletedCount)
      throw new ResourceNotFoundException(INBOX_NOT_FOUND_MESSAGE);
    return {
      deletedCount,
      summary: InboxSummaryResponseDto.fromData(
        await this.repo.summarize(recipientId),
      ),
    };
  }
}
