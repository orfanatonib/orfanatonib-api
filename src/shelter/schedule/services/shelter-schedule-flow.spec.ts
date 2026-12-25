import { ConflictException, Logger, NotFoundException } from "@nestjs/common";

import { CreateShelterScheduleService } from "./create-shelter-schedule.service";
import { DeleteShelterScheduleService } from "./delete-shelter-schedule.service";
import { ListShelterSchedulesService } from "./list-shelter-schedules.service";

beforeEach(() => {
  jest.spyOn(Logger.prototype, "log").mockImplementation();
});
afterEach(() => jest.restoreAllMocks());

const dto = {
  teamId: "t1",
  visitNumber: 3,
  visitDate: "2026-12-01",
  meetingDate: "2026-12-02",
} as never;

describe("CreateShelterScheduleService.execute", () => {
  function setup() {
    const repo = {
      findByTeamIdAndVisitNumber: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: "sch1" }),
      findById: jest.fn().mockResolvedValue({ id: "sch1", full: true }),
    };
    const teams = {
      findOneEntity: jest
        .fn()
        .mockResolvedValue({ id: "t1", shelter: { id: "s1" } }),
    };
    const events = {
      syncEventsForCreate: jest.fn().mockResolvedValue(undefined),
    };
    return {
      repo,
      teams,
      events,
      svc: new CreateShelterScheduleService(
        repo as never,
        teams as never,
        events as never,
      ),
    };
  }

  it("feliz: grava, sincroniza os eventos e devolve a agenda completa", async () => {
    const { svc, repo, events } = setup();
    await expect(svc.execute(dto)).resolves.toEqual({ id: "sch1", full: true });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ visitNumber: 3, team: { id: "t1" } }),
    );
    expect(events.syncEventsForCreate).toHaveBeenCalledTimes(1);
  });

  it("equipe inexistente: 404 e nada é gravado", async () => {
    const { svc, repo, teams } = setup();
    teams.findOneEntity.mockResolvedValue(null);
    await expect(svc.execute(dto)).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("visita duplicada para a mesma equipe: 409 e nada é gravado", async () => {
    const { svc, repo } = setup();
    repo.findByTeamIdAndVisitNumber.mockResolvedValue({ id: "old" });
    await expect(svc.execute(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(repo.create).not.toHaveBeenCalled();
  });
});

describe("DeleteShelterScheduleService.execute", () => {
  function setup() {
    const manager = {};
    const afterCommit = jest.fn();
    const removeForSchedule = jest.fn().mockResolvedValue(afterCommit);
    const scheduleRepo = {
      findById: jest.fn().mockResolvedValue({ id: "sch1" }),
      removeWithEvents: jest.fn(
        async (
          _id: string,
          work: (manager: object) => Promise<() => Promise<void>>,
        ) => {
          const finish = await work(manager);
          await finish();
        },
      ),
    };
    const svc = new DeleteShelterScheduleService(
      scheduleRepo as never,
      { removeForSchedule } as never,
      {} as never,
    );
    return { svc, scheduleRepo, removeForSchedule, manager, afterCommit };
  }
  it("usa o gerenciador da transação da agenda para apagar os eventos", async () => {
    const { svc, scheduleRepo, removeForSchedule, manager, afterCommit } =
      setup();
    await svc.execute("sch1", "actor");
    expect(scheduleRepo.removeWithEvents).toHaveBeenCalledWith(
      "sch1",
      expect.any(Function),
    );
    expect(removeForSchedule).toHaveBeenCalledWith("sch1", manager, "actor");
    expect(afterCommit).toHaveBeenCalledTimes(1);
  });
  it("propaga falhas sem disparar efeitos externos", async () => {
    const { svc, removeForSchedule, afterCommit } = setup();
    removeForSchedule.mockRejectedValueOnce(new Error("db"));
    await expect(svc.execute("sch1")).rejects.toThrow("db");
    expect(afterCommit).not.toHaveBeenCalled();
  });
  it("agenda inexistente: 404 sem tocar em eventos", async () => {
    const { svc, scheduleRepo, removeForSchedule } = setup();
    scheduleRepo.findById.mockResolvedValue(null);
    await expect(svc.execute("x")).rejects.toBeInstanceOf(NotFoundException);
    expect(removeForSchedule).not.toHaveBeenCalled();
  });
});

describe("ListShelterSchedulesService", () => {
  const req = (teamId?: string) =>
    ({ query: teamId ? { teamId } : {} }) as never;
  function setup(role?: string) {
    const repo = {
      findAll: jest
        .fn()
        .mockResolvedValue([{ team: { id: "t1" } }, { team: { id: "t2" } }]),
      findByLeaderId: jest.fn().mockResolvedValue([{ team: { id: "t1" } }]),
      findByMemberId: jest.fn().mockResolvedValue([{ team: { id: "t2" } }]),
    };
    const auth = {
      tryGetPayload: jest
        .fn()
        .mockResolvedValue(role ? { role, sub: "u1" } : null),
    };
    return {
      repo,
      svc: new ListShelterSchedulesService(repo as never, auth as never),
    };
  }

  it("visitante não vê nada", async () => {
    const { svc } = setup();
    await expect(svc.execute(req())).resolves.toEqual([]);
  });

  it("admin vê tudo, líder só as suas, membro só as da própria equipe", async () => {
    expect(await setup("admin").svc.execute(req())).toHaveLength(2);
    expect(await setup("leader").svc.execute(req())).toHaveLength(1);
    expect(await setup("member").svc.execute(req())).toHaveLength(1);
  });

  it("?teamId só estreita o que o papel já enxerga (membro não lê equipe alheia)", async () => {
    const { svc } = setup("member");
    await expect(svc.execute(req("t1"))).resolves.toEqual([]);
  });
});
