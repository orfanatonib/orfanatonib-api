import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { Request } from "express";
import { MediaItemProcessor } from "src/shared/media/media-item-processor";
import { MediaTargetType } from "src/shared/media/media-target-type.enum";
import { MediaItemEntity } from "src/shared/media/media-item/media-item.entity";
import { EventResponseDto } from "../dto/event-response.dto";
import { EventRepository } from "../event.repository";
import { AuthContextService } from "src/core/auth/services/auth-context.service";
import { allowedAudiencesFor } from "../utils/event-audience.util";
import { QueryEventDto } from "../dto/query-event.dto";

@Injectable()
export class GetEventService {
  private readonly logger = new Logger(GetEventService.name);

  constructor(
    private readonly eventRepo: EventRepository,
    private readonly mediaItemProcessor: MediaItemProcessor,
    private readonly authCtx: AuthContextService,
  ) {}

  private async getCtx(req: Request) {
    const p = await this.authCtx.tryGetPayload(req);
    return { role: p?.role?.toLowerCase() };
  }

  async findAll(
    req: Request,
    query?: QueryEventDto,
  ): Promise<EventResponseDto[]> {
    const ctx = await this.getCtx(req);

    const allowed: string[] = allowedAudiencesFor(ctx.role);

    const events = await this.eventRepo.findAll(allowed, query);

    if (!events.length) {
      return [];
    }

    const mediaMap = await this.buildMediaMap(events.map((e) => e.id));

    return events.map((event) => {
      const media = mediaMap.get(event.id)?.[0] ?? null;
      return EventResponseDto.fromEntity(event, media);
    });
  }

  async findOne(id: string, req: Request): Promise<EventResponseDto> {
    if (!id || typeof id !== "string") {
      throw new BadRequestException("Invalid ID provided");
    }

    const event = await this.eventRepo.findById(id);

    if (!event) {
      this.logger.warn(`Event not found: ID=${id}`);
      throw new NotFoundException("Event not found");
    }

    const ctx = await this.getCtx(req);
    const allowed: string[] = allowedAudiencesFor(ctx.role);

    if (!allowed.includes(event.audience)) {
      this.logger.warn(`Event not accessible by role=${ctx.role}: ID=${id}`);
      throw new NotFoundException("Event not found");
    }

    const media = await this.mediaItemProcessor.findMediaItemByTarget(
      event.id,
      MediaTargetType.Event,
    );

    return EventResponseDto.fromEntity(event, media);
  }

  async getUpcomingOrTodayEvents(req: Request): Promise<EventResponseDto[]> {
    const ctx = await this.getCtx(req);

    const allowed: string[] = allowedAudiencesFor(ctx.role);

    const calendar = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Manaus",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const today = calendar.format(new Date());

    const allEvents = await this.eventRepo.findAll(allowed);

    const futureEvents = allEvents.filter((event) => {
      // Agendas armazenam o dia civil. Interpretá-lo como UTC recua um dia em Manaus.
      if (/^\d{4}-\d{2}-\d{2}$/.test(event.date)) return event.date >= today;
      const instant = new Date(event.date);
      return (
        !Number.isNaN(instant.getTime()) && calendar.format(instant) >= today
      );
    });

    if (!futureEvents.length) {
      return [];
    }

    const mediaMap = await this.buildMediaMap(futureEvents.map((e) => e.id));

    return futureEvents.map((event) => {
      const media = mediaMap.get(event.id)?.[0] ?? null;
      return EventResponseDto.fromEntity(event, media);
    });
  }

  private async buildMediaMap(
    ids: string[],
  ): Promise<Map<string, MediaItemEntity[]>> {
    const mediaItems =
      await this.mediaItemProcessor.findManyMediaItemsByTargets(
        ids,
        MediaTargetType.Event,
      );

    const map = new Map<string, MediaItemEntity[]>();

    for (const item of mediaItems) {
      const group = map.get(item.targetId) || [];
      group.push(item);
      map.set(item.targetId, group);
    }

    return map;
  }
}
