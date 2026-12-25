import { Injectable, Logger } from "@nestjs/common";
import {
  AccessDeniedException,
  ResourceNotFoundException,
  RuleException,
} from "src/common/exceptions";
import { ShelterScheduleEntity } from "src/shelter/schedule/entities/shelter-schedule.entity";
import { AttendanceCategory } from "../entities/attendance.entity";
import { AttendanceRepository } from "../repositories/attendance.repository";
import { AttendanceScopeService } from "./attendance-scope.service";
import { AttendanceActor } from "../types";
import { RegisterAttendanceDto } from "../dto/register-attendance.dto";
import { RegisterTeamAttendanceDto } from "../dto/register-team-attendance.dto";
import { AttendanceResponseDto } from "../dto/attendance-response.dto";
import {
  ATTENDANCE_DEFAULT_CATEGORY,
  ATTENDANCE_MESSAGES,
  AttendanceLogs,
} from "../constants";
import {
  memberUsersOf,
  toAttendanceResponseDto,
} from "../mappers/attendance.mapper";

@Injectable()
export class RegisterAttendanceService {
  private readonly logger = new Logger(RegisterAttendanceService.name);

  constructor(
    private readonly repository: AttendanceRepository,
    private readonly scopeService: AttendanceScopeService,
  ) {}

  /** O próprio usuário lança a sua presença num encontro da equipe dele. */
  async registerOwn(
    actor: AttendanceActor,
    dto: RegisterAttendanceDto,
  ): Promise<AttendanceResponseDto> {
    const category = dto.category ?? ATTENDANCE_DEFAULT_CATEGORY;
    const schedule = await this.findScheduleOrFail(dto.scheduleId, category);
    const scope = await this.scopeService.resolve(actor);
    this.scopeService.assertBelongs(scope, schedule.team.id);

    const [saved] = await this.repository.saveBatch([
      {
        member: scope.user,
        schedule,
        category,
        type: dto.type,
        comment: dto.comment,
      },
    ]);

    this.logger.log(AttendanceLogs.REGISTERED(actor.userId, category));
    return toAttendanceResponseDto(saved);
  }

  /** O líder lança a frequência de vários membros de uma vez. */
  async registerTeam(
    actor: AttendanceActor,
    dto: RegisterTeamAttendanceDto,
  ): Promise<AttendanceResponseDto[]> {
    const scope = await this.scopeService.resolve(actor);
    this.scopeService.assertLeads(scope, dto.teamId);

    const category = dto.category ?? ATTENDANCE_DEFAULT_CATEGORY;
    const schedule = await this.findScheduleOrFail(dto.scheduleId, category);
    if (schedule.team.id !== dto.teamId) {
      throw new AccessDeniedException(ATTENDANCE_MESSAGES.SCHEDULE_OTHER_TEAM);
    }

    const team = await this.repository.findTeamWithMembers(dto.teamId);
    if (!team) {
      throw new ResourceNotFoundException(ATTENDANCE_MESSAGES.TEAM_NOT_FOUND);
    }

    const membersById = new Map(
      memberUsersOf(team).map((user) => [user.id, user]),
    );
    // Validate the entire payload before starting any writes.
    const entries = dto.attendances.map((entry) => {
      const member = membersById.get(entry.memberId);
      if (!member)
        throw new RuleException(
          ATTENDANCE_MESSAGES.MEMBER_NOT_IN_TEAM(entry.memberId),
        );
      return {
        member,
        schedule,
        category,
        type: entry.type,
        comment: entry.comment,
      };
    });
    const saved = await this.repository.saveBatch(entries);

    this.logger.log(AttendanceLogs.TEAM_REGISTERED(dto.teamId, saved.length));
    return saved.map(toAttendanceResponseDto);
  }

  private async findScheduleOrFail(
    scheduleId: string,
    category: AttendanceCategory,
  ): Promise<ShelterScheduleEntity> {
    const schedule = await this.repository.findScheduleWithTeam(scheduleId);
    if (!schedule) {
      throw new ResourceNotFoundException(
        ATTENDANCE_MESSAGES.SCHEDULE_NOT_FOUND,
      );
    }
    const date =
      category === AttendanceCategory.MEETING
        ? schedule.meetingDate
        : schedule.visitDate;
    if (!date) {
      throw new RuleException(ATTENDANCE_MESSAGES.SCHEDULE_WITHOUT_DATE);
    }
    return schedule;
  }
}
