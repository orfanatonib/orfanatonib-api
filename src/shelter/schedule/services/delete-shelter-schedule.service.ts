import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ShelterScheduleRepository } from "../shelter-schedule.repository";
import { DeleteEventService } from "src/content/event/services/delete-event.service";
import { GetTeamsService } from "src/shelter/team/services/get-teams.service";
import type { ShelterAccessContext } from "src/shelter/shelter/types";
import {
  assertCanAttemptScheduleWrite,
  assertCanManageScheduleIn,
} from "../utils/schedule-access.util";

@Injectable()
export class DeleteShelterScheduleService {
  private readonly logger = new Logger(DeleteShelterScheduleService.name);

  constructor(
    private readonly scheduleRepo: ShelterScheduleRepository,
    private readonly deleteEventService: DeleteEventService,
    private readonly getTeamsService: GetTeamsService,
  ) {}

  /** Entrada HTTP: admin, ou líder do abrigo da agenda (404 se não existe). */
  async executeAs(actor: ShelterAccessContext, id: string): Promise<void> {
    assertCanAttemptScheduleWrite(actor);
    const schedule = await this.scheduleRepo.findById(id);
    if (!schedule) {
      throw new NotFoundException(`Shelter schedule with ID ${id} not found`);
    }
    await assertCanManageScheduleIn(
      actor,
      schedule.team.shelter.id,
      this.getTeamsService,
    );
    return this.execute(id, actor.userId);
  }

  async execute(id: string, actorId?: string | null): Promise<void> {
    this.logger.log(`Deleting shelter schedule ${id}`);

    const schedule = await this.scheduleRepo.findById(id);
    if (!schedule) {
      throw new NotFoundException(`Shelter schedule with ID ${id} not found`);
    }

    await this.scheduleRepo.removeWithEvents(id, (manager) =>
      this.deleteEventService.removeForSchedule(id, manager, actorId),
    );
    this.logger.log(`Shelter schedule ${id} deleted successfully`);
  }
}
