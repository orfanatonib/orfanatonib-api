import { InboxNotificationSource as Source } from "../enums/inbox-notification-source.enum";
import { InboxNotificationTargetKind as Target } from "../enums/inbox-notification-target-kind.enum";
import { InboxNotificationType as Type } from "../enums/inbox-notification-type.enum";
import { InboxNoticeInput } from "../types";
const destinations = {
  [Type.CONTACT_RECEIVED]: [
    "contact:received",
    Source.PUBLIC_INTERACTION,
    Target.ADMIN_CONTACTS,
  ],
  [Type.USER_REGISTRATION_PENDING]: [
    "user:pending-approval",
    Source.PUBLIC_INTERACTION,
    Target.ADMIN_USERS,
  ],
  [Type.FEED_PHOTO_PENDING]: [
    "image-section:pending",
    Source.FEED_MODERATION,
    Target.ADMIN_SHELTER_PHOTOS,
  ],
  [Type.FEED_COMMENT_PENDING]: [
    "feed-comment:pending",
    Source.FEED_MODERATION,
    Target.ADMIN_FEED_COMMENTS,
  ],
  [Type.IDEA_PENDING]: [
    "ideas-section:pending",
    Source.CONTENT_MODERATION,
    Target.ADMIN_IDEAS_SECTIONS,
  ],
  [Type.COMMENT_RECEIVED]: [
    "comment:pending",
    Source.CONTENT_MODERATION,
    Target.ADMIN_COMMENTS,
  ],
  [Type.FEEDBACK_RECEIVED]: [
    "site-feedback:received",
    Source.COMMUNICATION,
    Target.ADMIN_FEEDBACKS,
  ],
  [Type.VISIT_REPORT_SUBMITTED]: [
    "visit-report:created",
    Source.SHELTER_OPERATION,
    Target.ADMIN_VISIT_REPORTS,
  ],
  [Type.ACCEPTED_CHRIST_REGISTERED]: [
    "accepted-christ:created",
    Source.SHELTER_OPERATION,
    Target.ADMIN_SHELTERED,
  ],
  [Type.INTEGRATION_CREATED]: [
    "integration:created",
    Source.SHELTER_OPERATION,
    Target.INTEGRATIONS_MANAGER,
  ],
  [Type.CRIMINAL_RECORD_SUBMITTED]: [
    "atendente:created",
    Source.SHELTER_OPERATION,
    Target.ADMIN_CRIMINAL_RECORDS,
  ],
  [Type.ACCOUNT_APPROVED]: [
    "user:approved",
    Source.PUBLIC_INTERACTION,
    Target.MEMBER_AREA,
  ],
  [Type.FEED_PHOTO_APPROVED]: [
    "image-section:approved",
    Source.FEED_MODERATION,
    Target.FEED_POST,
  ],
  [Type.FEED_PHOTO_REJECTED]: [
    "image-section:rejected",
    Source.FEED_MODERATION,
    Target.MEMBER_PHOTOS,
  ],
  [Type.FEED_COMMENT_APPROVED]: [
    "feed-comment:approved",
    Source.FEED_MODERATION,
    Target.FEED_POST,
  ],
  [Type.FEED_COMMENT_REJECTED]: [
    "feed-comment:rejected",
    Source.FEED_MODERATION,
    Target.FEED_POST,
  ],
  [Type.IDEA_APPROVED]: [
    "ideas-section:approved",
    Source.CONTENT_MODERATION,
    Target.IDEAS_PAGE,
  ],
  [Type.TEAM_ASSIGNMENT_CHANGED]: [
    "member-team",
    Source.SHELTER_OPERATION,
    Target.MEMBER_AREA,
  ],
  [Type.EVENT_CREATED]: ["event:created", Source.EVENTS, Target.EVENTS_PAGE],
  [Type.EVENT_UPDATED]: ["event:updated", Source.EVENTS, Target.EVENTS_PAGE],
  [Type.EVENT_DELETED]: ["event:deleted", Source.EVENTS, Target.EVENTS_PAGE],
  [Type.PAGELA_REMINDER]: [
    "pagela-reminder",
    Source.REMINDERS,
    Target.SHELTERED_AREA,
  ],
  [Type.VISIT_REPORT_REMINDER]: [
    "visit-report-reminder",
    Source.REMINDERS,
    Target.VISIT_REPORT_PENDINGS,
  ],
} as const;
// Previews intentionally omit user-supplied content and personal details.
export function domainNotice(
  type: keyof typeof destinations,
  targetId: string,
  actorId?: string | null,
  eventId = targetId,
  label = "",
): InboxNoticeInput {
  const [prefix, source, targetKind] = destinations[type];
  return {
    type,
    source,
    targetKind,
    targetId,
    actorId,
    label,
    dedupeKey: `${prefix}:${eventId}`,
  };
}
