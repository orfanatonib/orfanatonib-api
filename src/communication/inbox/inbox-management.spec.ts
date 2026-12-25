import { ResourceNotFoundException } from "src/common/exceptions";
import { InboxNotificationController } from "./inbox-notification.controller";
import { InboxCleanupScheduler } from "./inbox-cleanup.scheduler";
import { InboxNotificationRepository } from "./repositories/inbox-notification.repository";
import { UpdateInboxNotificationService } from "./services/update-inbox-notification.service";
import { DeleteInboxNotificationService } from "./services/delete-inbox-notification.service";
import { CreateInboxNotificationService } from "./services/create-inbox-notification.service";
import { InboxNotificationSource } from "./enums/inbox-notification-source.enum";
import { InboxNotificationType } from "./enums/inbox-notification-type.enum";
import { domainNotice } from "./utils/domain-notice";
it("deduplicates recipients and excludes the actor unless explicitly included", async () => {
  const repo = { createMany: jest.fn() };
  const service = new CreateInboxNotificationService(
    repo as never,
    { findAdminIds: () => ["a", "a", "", "b", " "] } as never,
  );
  const input = domainNotice(
    InboxNotificationType.COMMENT_RECEIVED,
    "item",
    "a",
  );
  await service.notifyAdmins(input);
  expect(repo.createMany).toHaveBeenCalledWith([
    expect.objectContaining({ recipientId: "b" }),
  ]);
  await service.notifyUser("a", input, { includeActor: true });
  expect(repo.createMany).toHaveBeenLastCalledWith([
    expect.objectContaining({ recipientId: "a" }),
  ]);
});
it("restricts every mutation to the session and hides foreign ids", async () => {
  const repo = {
    findOneFor: jest.fn(),
    setStatus: jest.fn().mockResolvedValue(0),
    remove: jest.fn().mockResolvedValue(0),
    summarize: () => ({ recentUnread: [], total: 0, unreadCount: 0 }),
  };
  const controller = new InboxNotificationController(
    new DeleteInboxNotificationService(repo as never),
    {} as never,
    new UpdateInboxNotificationService(repo as never),
  );
  const req = { user: { userId: "owner" } } as never;
  await expect(controller.unread(req, "foreign")).rejects.toBeInstanceOf(
    ResourceNotFoundException,
  );
  await expect(controller.remove(req, "foreign")).rejects.toBeInstanceOf(
    ResourceNotFoundException,
  );
  await controller.bulkDelete(req, { ids: ["foreign"] });
  await controller.bulkStatus(req, { ids: ["foreign"], read: true });
  await controller.clear(req);
  expect(repo.remove.mock.calls).toEqual([
    ["owner", ["foreign"]],
    ["owner", ["foreign"]],
    ["owner", undefined],
  ]);
  expect(repo.setStatus.mock.calls).toEqual([
    ["owner", ["foreign"], false],
    ["owner", ["foreign"], true],
  ]);
});
it("escapes wildcard filters and aggregates summary in one statement", async () => {
  const chain = () => jest.fn().mockReturnThis();
  const qb = {
    select: chain(),
    addSelect: chain(),
    where: chain(),
    andWhere: chain(),
    orderBy: chain(),
    addOrderBy: chain(),
    skip: chain(),
    take: chain(),
    getManyAndCount: () => [[], 0],
    getRawOne: jest.fn().mockResolvedValue({ unreadCount: "1", total: "3" }),
  };
  const repo = new InboxNotificationRepository({
    createQueryBuilder: () => qb,
  } as never);
  await repo.findPage("a", {
    readOnly: true,
    unreadOnly: false,
    page: 1,
    limit: 4,
    search: "%_",
    source: InboxNotificationSource.EVENTS,
  });
  expect(qb.andWhere).toHaveBeenCalledWith("n.readAt IS NOT NULL");
  expect(qb.andWhere).toHaveBeenCalledWith(expect.any(String), {
    source: "EVENTS",
  });
  expect(qb.andWhere).toHaveBeenCalledWith(expect.any(String), {
    term: "%\\%\\_%",
  });
  expect(await repo.summarize("a")).toMatchObject({ total: 3, unreadCount: 1 });
  expect(qb.getRawOne).toHaveBeenCalledTimes(1);
});
it("cleanup distinguishes the last read date from the creation date", async () => {
  const qb = {
    delete: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const repo = new InboxNotificationRepository({
    createQueryBuilder: () => qb,
  } as never);
  await new InboxCleanupScheduler(repo).cleanup();
  expect(qb.where).toHaveBeenCalledWith(
    expect.stringMatching(
      /readAt < NOW\(\) - INTERVAL 90 DAY OR \(readAt IS NULL AND createdAt < NOW\(\) - INTERVAL 180 DAY\)/,
    ),
  );
  expect(qb.execute).toHaveBeenCalledTimes(1);
});
