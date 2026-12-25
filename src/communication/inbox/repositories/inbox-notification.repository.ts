import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Not, IsNull, Repository } from "typeorm";

import { escapeLike } from "src/shared/list-query/list-query.util";
import { InboxNotificationEntity } from "../entities/inbox-notification.entity";
import { InboxNoticeRow, InboxPageQuery, InboxSummaryData } from "../types";

@Injectable()
export class InboxNotificationRepository {
  constructor(
    @InjectRepository(InboxNotificationEntity)
    private readonly repo: Repository<InboxNotificationEntity>,
  ) {}

  /**
   * Insere ignorando o que já existe (mesmo destinatário e mesmo `dedupeKey`): é o que torna o envio
   * idempotente em retry e em duplo clique. Devolve quantos avisos novos foram criados.
   */
  async createMany(rows: readonly InboxNoticeRow[]): Promise<number> {
    if (rows.length === 0) return 0;
    const result = await this.repo
      .createQueryBuilder()
      .insert()
      .into(InboxNotificationEntity)
      .values(rows.map((row) => ({ ...row, readAt: null })))
      .orIgnore()
      .execute();
    const raw = result.raw as { affectedRows?: number } | undefined;
    return raw?.affectedRows ?? rows.length;
  }

  async findPage(
    recipientId: string,
    query: InboxPageQuery,
  ): Promise<{ items: InboxNotificationEntity[]; total: number }> {
    const qb = this.repo
      .createQueryBuilder("n")
      .where("n.recipientId = :recipientId", { recipientId });
    if (query.unreadOnly) qb.andWhere("n.readAt IS NULL");
    if (query.readOnly) qb.andWhere("n.readAt IS NOT NULL");
    if (query.source)
      qb.andWhere("n.source = :source", { source: query.source });
    if (query.search?.trim())
      qb.andWhere("(n.title LIKE :term OR n.preview LIKE :term)", {
        term: "%" + escapeLike(query.search.trim()) + "%",
      });
    if (query.type) qb.andWhere("n.type = :type", { type: query.type });
    const [items, total] = await qb
      .orderBy("n.createdAt", "DESC")
      .addOrderBy("n.id", "DESC")
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return { items, total };
  }

  async summarize(recipientId: string): Promise<InboxSummaryData> {
    const raw = await this.repo
      .createQueryBuilder("n")
      .select("COUNT(*)", "total")
      .addSelect("COALESCE(SUM(n.readAt IS NULL),0)", "unreadCount")
      .addSelect("MAX(n.updatedAt)", "lastChangedAt")
      .where("n.recipientId = :recipientId", { recipientId })
      .getRawOne<{
        total: string;
        unreadCount: string;
        lastChangedAt: Date | null;
      }>();
    return {
      total: Number(raw?.total ?? 0),
      unreadCount: Number(raw?.unreadCount ?? 0),
      lastChangedAt: raw?.lastChangedAt ?? null,
      recentUnread: [],
    };
  }
  countUnread(recipientId: string) {
    return this.repo.countBy({ recipientId, readAt: IsNull() });
  }
  async setStatus(recipientId: string, ids: string[], read: boolean) {
    const result = await this.repo.update(
      { recipientId, id: In(ids), readAt: read ? IsNull() : Not(IsNull()) },
      {
        readAt: read ? () => "CURRENT_TIMESTAMP(6)" : null,
        updatedAt: () => "CURRENT_TIMESTAMP(6)",
      },
    );
    return result.affected ?? 0;
  }
  async remove(recipientId: string, ids?: string[]) {
    return (
      (
        await this.repo.delete(
          ids
            ? { recipientId, id: In(ids) }
            : { recipientId, readAt: Not(IsNull()) },
        )
      ).affected ?? 0
    );
  }
  purgeExpired() {
    return this.repo
      .createQueryBuilder()
      .delete()
      .where(
        "readAt < NOW() - INTERVAL 90 DAY OR (readAt IS NULL AND createdAt < NOW() - INTERVAL 180 DAY)",
      )
      .execute();
  }
  findOneFor(
    id: string,
    recipientId: string,
  ): Promise<InboxNotificationEntity | null> {
    return this.repo.findOne({ where: { id, recipientId } });
  }

  /** Idempotente: repetir mantém o primeiro `readAt`. Devolve `false` se o aviso não é do destinatário. */
  async markRead(id: string, recipientId: string): Promise<boolean> {
    const found = await this.repo.exist({ where: { id, recipientId } });
    if (!found) return false;
    await this.repo
      .createQueryBuilder()
      .update(InboxNotificationEntity)
      .set({
        readAt: () => "CURRENT_TIMESTAMP(6)",
        updatedAt: () => "CURRENT_TIMESTAMP(6)",
      })
      .where("id = :id AND recipientId = :recipientId AND readAt IS NULL", {
        id,
        recipientId,
      })
      .execute();
    return true;
  }

  async markAllRead(recipientId: string): Promise<number> {
    const result = await this.repo
      .createQueryBuilder()
      .update(InboxNotificationEntity)
      .set({
        readAt: () => "CURRENT_TIMESTAMP(6)",
        updatedAt: () => "CURRENT_TIMESTAMP(6)",
      })
      .where("recipientId = :recipientId AND readAt IS NULL", { recipientId })
      .execute();
    return result.affected ?? 0;
  }
}
