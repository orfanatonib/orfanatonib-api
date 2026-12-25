import { Injectable, Logger } from "@nestjs/common";

import { GetUsersService } from "src/core/user/services/get-user.service";

import { InboxNoticeInput } from "../types";
import { InboxNotificationRepository } from "../repositories/inbox-notification.repository";
import { buildNoticeRows } from "../utils/inbox-notice.utils";

@Injectable()
export class CreateInboxNotificationService {
  private readonly logger = new Logger(CreateInboxNotificationService.name);

  constructor(
    private readonly notifications: InboxNotificationRepository,
    private readonly users: GetUsersService,
  ) {}

  /**
   * Avisa os administradores ativos, exceto o autor por padrão. Nunca lança: o aviso é auxiliar, e uma falha aqui (banco, lista de
   * admins) não pode desfazer nem travar a operação que o originou. Devolve quantos avisos novos nasceram.
   */
  async notifyAdmins(
    input: InboxNoticeInput,
    options?: { includeActor?: boolean },
  ): Promise<number> {
    try {
      const adminIds = await this.users.findAdminIds();
      return await this.notifyUsers(adminIds, input, options);
    } catch {
      this.logger.error("Falha ao buscar administradores");
      return 0;
    }
  }
  notifyUser(
    id: string | null | undefined,
    input: InboxNoticeInput,
    options?: { includeActor?: boolean },
  ) {
    return this.notifyUsers(id ? [id] : [], input, options);
  }
  async notifyUsers(
    ids: readonly string[],
    input: InboxNoticeInput,
    options?: { includeActor?: boolean },
  ): Promise<number> {
    try {
      return await this.notifications.createMany(
        buildNoticeRows(
          input,
          ids.filter(
            (id) =>
              id?.trim() && (options?.includeActor || id !== input.actorId),
          ),
        ),
      );
    } catch {
      this.logger.error(`Falha ao criar aviso ${input.type}`);
      return 0;
    }
  }
}
