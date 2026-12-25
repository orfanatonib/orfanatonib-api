import { InboxNoticeInput } from "src/communication/inbox/types";
import { CreateInboxNotificationService } from "src/communication/inbox/services/create-inbox-notification.service";
import { InboxNotificationType as NoticeType } from "src/communication/inbox/enums/inbox-notification-type.enum";
import { domainNotice } from "src/communication/inbox/utils/domain-notice";
import { Optional, Injectable, Logger } from "@nestjs/common";
import { NotificationService } from "src/communication/notification/services/notification.service";
import { UserRepository } from "../../../core/user/user.repository";
import { UserRole } from "../../../core/auth/auth.types";
import { EventEntity, EventAudience } from "../entities/event.entity";
import {
  EventAction,
  EventNotificationLogs,
  EventNotificationMessages,
} from "../constants/event-notification.constants";

/** Mensagem de um `unknown` vindo de `catch`, sem `any`. */
const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

@Injectable()
export class EventNotificationHelper {
  private readonly logger = new Logger(EventNotificationHelper.name);

  constructor(
    private readonly notificationService: NotificationService,
    private readonly userRepo: UserRepository,
    @Optional() private readonly inbox?: CreateInboxNotificationService,
  ) {}

  async notifyEventCreated(
    event: EventEntity,
    actorId?: string | null,
  ): Promise<void> {
    this.logger.log(
      EventNotificationLogs.NOTIFICATION_STARTED(event.id, EventAction.CREATED),
    );

    try {
      const recipientEmails = await this.getRecipientEmailsByAudience(
        event.audience,
        domainNotice(
          NoticeType.EVENT_CREATED,
          event.id,
          actorId,
          event.id + ":" + (event.updatedAt?.toISOString() ?? ""),
          event.title,
        ),
      );

      if (recipientEmails.length === 0) {
        this.logger.warn(EventNotificationLogs.NO_RECIPIENTS(event.audience));
        return;
      }

      await this.sendNotification(event, EventAction.CREATED, recipientEmails);

      this.logger.log(
        EventNotificationLogs.NOTIFICATION_COMPLETED(
          event.id,
          recipientEmails.length,
        ),
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error sending event created notification: ${reasonOf(error)}`,
      );
    }
  }

  async notifyEventDeleted(
    event: EventEntity,
    actorId?: string | null,
  ): Promise<void> {
    this.logger.log(
      EventNotificationLogs.NOTIFICATION_STARTED(event.id, EventAction.DELETED),
    );

    try {
      const recipientEmails = await this.getRecipientEmailsByAudience(
        event.audience,
        domainNotice(
          NoticeType.EVENT_DELETED,
          event.id,
          actorId,
          event.id + ":" + (event.updatedAt?.toISOString() ?? ""),
          event.title,
        ),
      );

      if (recipientEmails.length === 0) {
        this.logger.warn(EventNotificationLogs.NO_RECIPIENTS(event.audience));
        return;
      }

      await this.sendNotification(event, EventAction.DELETED, recipientEmails);

      this.logger.log(
        EventNotificationLogs.NOTIFICATION_COMPLETED(
          event.id,
          recipientEmails.length,
        ),
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error sending event deleted notification: ${reasonOf(error)}`,
      );
    }
  }

  async notifyEventUpdated(
    originalEvent: EventEntity,
    updatedEvent: EventEntity,
    actorId?: string | null,
  ): Promise<void> {
    this.logger.log(
      EventNotificationLogs.NOTIFICATION_STARTED(
        updatedEvent.id,
        EventAction.UPDATED,
      ),
    );

    try {
      const dateChanged = originalEvent.date !== updatedEvent.date;
      const locationChanged = originalEvent.location !== updatedEvent.location;
      const titleChanged = originalEvent.title !== updatedEvent.title;
      const descriptionChanged =
        originalEvent.description !== updatedEvent.description;
      const audienceChanged = originalEvent.audience !== updatedEvent.audience;

      const hasRelevantChanges =
        dateChanged ||
        locationChanged ||
        titleChanged ||
        descriptionChanged ||
        audienceChanged;

      if (!hasRelevantChanges) {
        this.logger.log(
          `No relevant changes for event ${updatedEvent.id}, skipping notification`,
        );
        return;
      }

      if (audienceChanged) {
        await this.handleAudienceChange(originalEvent, updatedEvent, actorId);
      } else {
        const recipientEmails = await this.getRecipientEmailsByAudience(
          updatedEvent.audience,
          domainNotice(
            NoticeType.EVENT_UPDATED,
            updatedEvent.id,
            actorId,
            updatedEvent.id +
              ":" +
              (updatedEvent.updatedAt?.toISOString() ?? ""),
            updatedEvent.title,
          ),
        );

        if (recipientEmails.length > 0) {
          const action = this.determineUpdateAction(
            dateChanged,
            locationChanged,
            titleChanged,
            descriptionChanged,
          );

          await this.sendNotification(updatedEvent, action, recipientEmails);
          this.logger.log(
            EventNotificationLogs.NOTIFICATION_COMPLETED(
              updatedEvent.id,
              recipientEmails.length,
            ),
          );
        }
      }
    } catch (error: unknown) {
      this.logger.error(
        `Error sending event updated notification: ${reasonOf(error)}`,
      );
    }
  }

  private async handleAudienceChange(
    originalEvent: EventEntity,
    updatedEvent: EventEntity,
    actorId?: string | null,
  ): Promise<void> {
    const notice = domainNotice(
      NoticeType.EVENT_UPDATED,
      updatedEvent.id,
      actorId,
      updatedEvent.id + ":" + (updatedEvent.updatedAt?.toISOString() ?? ""),
      updatedEvent.title,
    );
    const oldAudience = originalEvent.audience;
    const newAudience = updatedEvent.audience;

    this.logger.log(
      `Audience changed from ${oldAudience} to ${newAudience} for event ${updatedEvent.id}`,
    );

    if (
      oldAudience === EventAudience.LEADERS &&
      (newAudience === EventAudience.MEMBERS ||
        newAudience === EventAudience.ALL)
    ) {
      const memberEmails = await this.getEmailsByRoles(
        [UserRole.MEMBER],
        notice,
      );
      if (memberEmails.length > 0) {
        await this.sendNotification(
          updatedEvent,
          EventAction.CREATED,
          memberEmails,
        );
        this.logger.log(
          `Sent NEW EVENT to ${memberEmails.length} members who gained access`,
        );
      }

      const leaderAdminEmails = await this.getEmailsByRoles(
        [UserRole.LEADER, UserRole.ADMIN],
        notice,
      );
      if (leaderAdminEmails.length > 0) {
        await this.sendNotification(
          updatedEvent,
          EventAction.AUDIENCE_CHANGED,
          leaderAdminEmails,
        );
        this.logger.log(
          `Sent AUDIENCE CHANGE to ${leaderAdminEmails.length} leaders/admins`,
        );
      }
      return;
    }

    if (
      (oldAudience === EventAudience.MEMBERS ||
        oldAudience === EventAudience.ALL) &&
      newAudience === EventAudience.LEADERS
    ) {
      const memberEmails = await this.getEmailsByRoles([UserRole.MEMBER], {
        ...notice,
        label: "",
      });
      if (memberEmails.length > 0) {
        await this.sendNotification(
          updatedEvent,
          EventAction.LOST_ACCESS,
          memberEmails,
        );
        this.logger.log(
          `Sent LOST ACCESS to ${memberEmails.length} members who lost access`,
        );
      }

      const leaderAdminEmails = await this.getEmailsByRoles(
        [UserRole.LEADER, UserRole.ADMIN],
        notice,
      );
      if (leaderAdminEmails.length > 0) {
        await this.sendNotification(
          updatedEvent,
          EventAction.AUDIENCE_CHANGED,
          leaderAdminEmails,
        );
        this.logger.log(
          `Sent AUDIENCE CHANGE to ${leaderAdminEmails.length} leaders/admins`,
        );
      }
      return;
    }

    if (
      (oldAudience === EventAudience.MEMBERS &&
        newAudience === EventAudience.ALL) ||
      (oldAudience === EventAudience.ALL &&
        newAudience === EventAudience.MEMBERS)
    ) {
      const allRegisteredEmails = await this.getEmailsByRoles(
        [UserRole.MEMBER, UserRole.LEADER, UserRole.ADMIN],
        notice,
      );
      if (allRegisteredEmails.length > 0) {
        await this.sendNotification(
          updatedEvent,
          EventAction.AUDIENCE_CHANGED,
          allRegisteredEmails,
        );
        this.logger.log(
          `Sent AUDIENCE CHANGE to ${allRegisteredEmails.length} registered users`,
        );
      }
      return;
    }
  }

  private async getEmailsByRoles(
    roles: UserRole[],
    notice: InboxNoticeInput,
  ): Promise<string[]> {
    const users = await this.userRepo.findByRoles(roles);
    await this.inbox?.notifyUsers(
      users.filter((u) => u.active).map((u) => u.id),
      notice,
    );
    return users.filter((u) => u.active && u.email).map((u) => u.email);
  }

  private determineUpdateAction(
    dateChanged: boolean,
    locationChanged: boolean,
    titleChanged: boolean,
    descriptionChanged: boolean,
  ): EventAction {
    if (titleChanged || descriptionChanged) {
      return EventAction.UPDATED;
    }

    if (dateChanged && !locationChanged) {
      return EventAction.DATE_CHANGED;
    }

    if (locationChanged && !dateChanged) {
      return EventAction.LOCATION_CHANGED;
    }

    return EventAction.UPDATED;
  }

  private async getRecipientEmailsByAudience(
    audience: EventAudience,
    notice: InboxNoticeInput,
  ): Promise<string[]> {
    switch (audience) {
      case EventAudience.ALL:
      case EventAudience.MEMBERS:
        return this.getEmailsByRoles(
          [UserRole.MEMBER, UserRole.LEADER, UserRole.ADMIN],
          notice,
        );

      case EventAudience.LEADERS:
        return this.getEmailsByRoles([UserRole.LEADER, UserRole.ADMIN], notice);

      default:
        return [];
    }
  }

  private async sendNotification(
    event: EventEntity,
    action: EventAction,
    recipientEmails: string[],
  ): Promise<void> {
    // O texto do aviso é decidido aqui: o módulo de notificação deixou de
    // importar o enum de ações e as mensagens deste módulo.
    const messages =
      EventNotificationMessages[
        action.toUpperCase() as keyof typeof EventNotificationMessages
      ];

    await this.notificationService.sendEventNotification(
      {
        title: event.title,
        description: event.description,
        date: event.date,
        location: event.location,
        actionLabel: messages.action,
        subjectLine: messages.subject,
      },
      recipientEmails,
    );
  }
}
