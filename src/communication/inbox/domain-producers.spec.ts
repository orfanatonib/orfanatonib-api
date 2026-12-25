import { CreateContactService } from "src/communication/contact/services/create-contact.service";
import { RegisterService } from "src/core/auth/services/register.service";
import { FeedCommentNotificationService } from "src/content/page/feed-photo-comment/services/feed-comment-notification.service";
import { CreateIdeasSectionService } from "src/content/page/ideas-section/services/create-ideas-section.service";
import { CreateCommentService } from "src/communication/comment/services/create-comment.service";
import { CreateSiteFeedbackService } from "src/communication/feedback/services/create-site-feedback.service";
import { CreateVisitReportService } from "src/shelter/visit-report/services/create-visit-report.service";
import { CreateAcceptedChristService } from "src/shelter/accepted-christ/services/create-accepted-christ.service";
import { CreateIntegrationService } from "src/shelter/integration/services/create-integration.service";
import { CreateAtendenteService } from "src/shelter/atendente/services/create-atendente.service";
import { UpdateUserService } from "src/core/user/services/update-user.service";
import { RejectImageSectionService } from "src/content/page/image-section/services/reject-image-section.service";
import { AttachIdeasSectionService } from "src/content/page/ideas-section/services/attach-ideas-section.service";
import { UpdateMemberProfileService } from "src/shelter/member-profile/services/update-member-profile.service";
import { PagelaReminderService } from "src/shelter/reminders/services/pagela-reminder.service";
import { VisitReportReminderService } from "src/shelter/reminders/services/visit-report-reminder.service";
import { EventNotificationHelper } from "src/content/event/services/event-notification.helper";
import { UserRole } from "src/core/auth/auth.types";
import { EventAudience } from "src/content/event/entities/event.entity";
import { InboxNotificationType as Type } from "./enums/inbox-notification-type.enum";

const admin = jest.fn(),
  user = jest.fn<void, [string, unknown]>(),
  users = jest.fn();
const inbox = {
  notifyAdmins: admin,
  notifyUser: user,
  notifyUsers: users,
} as never;
const saved = { id: "item", createdAt: new Date(), updatedAt: new Date() };
const noop = jest.fn();
const empty = {} as never;
const actor = { userId: "actor", role: UserRole.ADMIN } as never;
const admins = { findAdminEmails: () => [] } as never;
const batch = { newBatch: () => ({ commit: noop }), store: noop } as never;
const expectAdmin = (type: Type, id = "item") =>
  expect(admin).toHaveBeenCalledWith(
    expect.objectContaining({ type, targetId: id, label: "" }),
  );
const expectUser = (type: Type) =>
  expect(user).toHaveBeenCalledWith(
    "author",
    expect.objectContaining({ type }),
  );
beforeEach(() => jest.clearAllMocks());
it("public contact, comments and ratings never copy submitted fields", async () => {
  await new CreateContactService(
    { saveContact: () => saved } as never,
    empty,
    admins,
    inbox,
  ).execute({});
  expectAdmin(Type.CONTACT_RECEIVED);
  await new CreateCommentService(
    { createAndSave: () => saved } as never,
    empty,
    admins,
    inbox,
  ).execute(empty, "actor");
  expectAdmin(Type.COMMENT_RECEIVED);
  await new CreateSiteFeedbackService(
    { create: noop, save: () => saved } as never,
    empty,
    admins,
    inbox,
  ).execute(empty, "actor");
  expectAdmin(Type.FEEDBACK_RECEIVED);
});
it("registration and completion notify admins, activation notifies the account", async () => {
  const pending = { id: "author", active: false, role: UserRole.MEMBER };
  const registration = new RegisterService(
    { findByEmail: noop, findByIdOrNull: () => pending } as never,
    { create: () => pending } as never,
    { update: noop } as never,
    empty,
    { requestFor: noop } as never,
    { verify: () => pending.id } as never,
    inbox,
  );
  await registration.register(empty);
  await registration.completeRegister(empty);
  expect(admin).toHaveBeenCalledTimes(2);
  expectAdmin(Type.USER_REGISTRATION_PENDING, "author");
  await new UpdateUserService(
    {
      findById: () => pending,
      update: () => ({ ...pending, active: true }),
    } as never,
    { createForUser: noop } as never,
    empty,
    empty,
    empty,
    { sendAccountApproved: noop } as never,
    inbox,
  ).update("author", { active: true });
  expectUser(Type.ACCOUNT_APPROVED);
});
it("comment moderation targets the post even without email", async () => {
  const svc = new FeedCommentNotificationService(empty, admins, empty, inbox);
  const comment = {
    ...saved,
    authorId: "author",
    sectionId: "post",
    moderatedById: "actor",
  } as never;
  await svc.notifyPending(comment);
  await svc.notifyApproved(comment);
  await svc.notifyRejected(comment);
  expectAdmin(Type.FEED_COMMENT_PENDING);
  expectUser(Type.FEED_COMMENT_APPROVED);
  expectUser(Type.FEED_COMMENT_REJECTED);
  expect(user.mock.calls[0][1]).toMatchObject({
    targetId: "post",
    actorId: "actor",
  });
});
it("idea attachment targets its new page", async () => {
  const section = { ...saved, user: { id: "author", name: "Ana" } };
  const repo = {
    createUnattached: () => section,
    findById: () => section,
    findPageById: () => ({ id: "page" }),
    attachToPage: () => section,
  } as never;
  const media = {
    assertUploadsResolvable: noop,
    replaceAll: () => [],
  } as never;
  await new CreateIdeasSectionService(repo, media, inbox).execute(
    empty,
    {},
    "author",
  );
  expectAdmin(Type.IDEA_PENDING);
  await new AttachIdeasSectionService(repo, media, inbox).execute(
    saved.id,
    "page",
    empty,
    {},
    "actor",
  );
  expectUser(Type.IDEA_APPROVED);
  expect(user.mock.calls[0][1]).toMatchObject({ targetId: "page" });
});
it("rejection notifies the author only once", async () => {
  const section = { ...saved, author: { id: "author" } };
  const svc = new RejectImageSectionService(
    { findOne: () => section, save: noop } as never,
    { findManyMediaItemsByTargets: () => [] } as never,
    empty,
    inbox,
  );
  await svc.reject(saved.id, "reason", "actor");
  await svc.reject(saved.id, "reason", "actor");
  expectUser(Type.FEED_PHOTO_REJECTED);
  expect(user).toHaveBeenCalledTimes(1);
});
it("visit report and decision go to administrators", async () => {
  await new CreateVisitReportService(
    { findByScheduleId: noop, create: () => saved } as never,
    { findById: () => saved } as never,
    inbox,
  ).execute(empty, actor);
  expectAdmin(Type.VISIT_REPORT_SUBMITTED);
  await new CreateAcceptedChristService(
    {
      findShelteredById: () => saved,
      create: noop,
      save: () => saved,
    } as never,
    { assertCanAccessSheltered: noop } as never,
    inbox,
  ).createAs(actor, empty);
  expectAdmin(Type.ACCEPTED_CHRIST_REGISTERED);
});
it("integration and PDF submission use only the saved resource id", async () => {
  await new CreateIntegrationService(
    { create: () => saved } as never,
    empty,
    batch,
    inbox,
  ).execute(empty, undefined, "actor");
  expectAdmin(Type.INTEGRATION_CREATED);
  await new CreateAtendenteService(
    {
      runInTransaction: (work: () => Promise<unknown>) => work(),
      create: () => saved,
    } as never,
    { findMediaItemByTarget: noop } as never,
    batch,
    { withReadableUrl: noop } as never,
    inbox,
  ).execute({ name: "Pessoa" } as never, { estadual: {} as never }, "actor");
  expectAdmin(Type.CRIMINAL_RECORD_SUBMITTED);
});
it("team reassignment targets the affected member", async () => {
  await new UpdateMemberProfileService(
    { findOneWithShelterAndLeaderOrFail: noop } as never,
    { tryGetPayload: () => ({ role: UserRole.ADMIN, sub: "actor" }) } as never,
    { findOne: () => ({ user: { id: "author" } }) } as never,
    empty,
    { assignMemberToTeam: () => ({ changed: true }) } as never,
    empty,
    inbox,
  ).manageTeam("member", { shelterId: "s", numberTeam: 1 }, empty);
  expectUser(Type.TEAM_ASSIGNMENT_CHANGED);
});
it("schedule changes use active recipients and pass the actor", async () => {
  const svc = new EventNotificationHelper(
    empty,
    {
      findByRoles: () => [
        { id: "author", active: true },
        { id: "off", active: false },
      ],
    } as never,
    inbox,
  );
  const event = { ...saved, title: "Visita", audience: EventAudience.LEADERS };
  await svc.notifyEventCreated(event as never, "actor");
  await svc.notifyEventUpdated(
    event as never,
    { ...event, title: "Nova visita" } as never,
    "actor",
  );
  await svc.notifyEventDeleted(event as never, "actor");
  for (const type of [
    Type.EVENT_CREATED,
    Type.EVENT_UPDATED,
    Type.EVENT_DELETED,
  ])
    expect(users).toHaveBeenCalledWith(
      ["author"],
      expect.objectContaining({ actorId: "actor", type }),
    );
});
it("reminders go to the team leaders", async () => {
  const pending = {
    findTeamLeaders: () => [{ userId: "author", email: "test@example.org" }],
    findVisitsWithoutReport: () => [
      { scheduleId: "schedule", visitDate: "2026-01-01" },
    ],
    findLatestPastVisit: () => ({ year: 2026, visit: 1 }),
    hasAnyPagela: () => true,
    findShelteredWithoutPagela: () => [
      { shelterId: "s", pendingCount: 1, year: 2026, visit: 1 },
    ],
  } as never;
  const email = {
    sendPagelaReminder: noop,
    sendVisitReportReminder: noop,
  } as never;
  await new VisitReportReminderService(pending, email, inbox).run();
  await new PagelaReminderService(pending, email, inbox).run();
  expectUser(Type.VISIT_REPORT_REMINDER);
  expectUser(Type.PAGELA_REMINDER);
});
