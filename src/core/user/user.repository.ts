import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { UserEntity } from "./entities/user.entity";
import { GetUsersQueryDto } from "./dto/get-users-query.dto";
import { UserRole } from "../auth/auth.types";
import { createdRange } from "src/shared/list-query/list-query.util";

@Injectable()
export class UserRepository {
  hasActiveAccount(id: string, role?: UserRole): Promise<boolean> {
    return this.repo.existsBy({ id, active: true, ...(role ? { role } : {}) });
  }

  constructor(
    @InjectRepository(UserEntity)
    private readonly repo: Repository<UserEntity>,
  ) {}

  async create(user: Partial<UserEntity>): Promise<UserEntity> {
    const newUser = this.repo.create(user);
    return this.repo.save(newUser);
  }

  async findAll(): Promise<UserEntity[]> {
    return this.repo.find();
  }

  async findAllAdmins(): Promise<UserEntity[]> {
    return this.repo.find({ where: { role: UserRole.ADMIN, active: true } });
  }

  async findByRoles(roles: UserRole[]): Promise<UserEntity[]> {
    return this.repo.find({
      where: roles.map((role) => ({ role, active: true })),
    });
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.repo.findOne({ where: { email } });
  }

  async findByIdWithProfiles(id: string): Promise<UserEntity | null> {
    return this.repo.findOne({
      where: { id },
      relations: {
        memberProfile: { team: { shelter: { address: true } } },
        leaderProfile: { teams: { shelter: { address: true } } },
      },
    });
  }

  async update(id: string, data: Partial<UserEntity>): Promise<UserEntity> {
    await this.repo.update(id, data);
    const updated = await this.findById(id);
    if (!updated) throw new Error("UserEntity not found after update");
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async rotateRefreshToken(
    id: string,
    previous: string,
    next: string,
  ): Promise<boolean> {
    const result = await this.repo.update(
      { id, active: true, refreshToken: previous },
      { refreshToken: next },
    );
    return result.affected === 1;
  }

  async updateRefreshToken(
    id: string,
    refreshToken: string | null,
  ): Promise<void> {
    await this.repo.update(id, { refreshToken });
  }

  async findAllPaginated(q: GetUsersQueryDto) {
    const {
      page = 1,
      limit: rawLimit = 12,
      q: term,
      role,
      active,
      completed,
      createdFrom,
      createdTo,
      sort = "updatedAt",
      order = "DESC",
    } = q;

    const limit = Math.min(Math.max(rawLimit, 1), 100);
    const skip = (page - 1) * limit;

    const sortable: Record<string, string> = {
      name: "u.name",
      email: "u.email",
      phone: "u.phone",
      role: "u.role",
      createdAt: "u.createdAt",
      updatedAt: "u.updatedAt",
    };
    const sortCol = sortable[sort] ?? "u.updatedAt";
    const sortDir = (order || "DESC").toUpperCase() === "ASC" ? "ASC" : "DESC";

    const qb = this.repo
      .createQueryBuilder("u")
      .select([
        "u.id",
        "u.createdAt",
        "u.updatedAt",
        "u.email",
        "u.phone",
        "u.name",
        "u.active",
        "u.completed",
        "u.commonUser",
        "u.role",
      ]);

    qb.andWhere("LOWER(u.role) <> :adminRole", { adminRole: "admin" });

    if (term?.trim()) {
      const like = `%${term.trim()}%`;
      qb.andWhere(
        "(LOWER(u.name) LIKE LOWER(:like) OR LOWER(u.email) LIKE LOWER(:like) OR LOWER(u.phone) LIKE LOWER(:like) OR LOWER(u.role) LIKE LOWER(:like))",
        { like },
      );
    }

    if (role) {
      qb.andWhere("u.role = :role", { role });
    }

    if (active === "active") {
      qb.andWhere("u.active = :active", { active: true });
    } else if (active === "inactive") {
      qb.andWhere("u.active = :active", { active: false });
    }

    if (completed === "completed") {
      qb.andWhere("u.completed = :completed", { completed: true });
    } else if (completed === "incomplete") {
      qb.andWhere("u.completed = :completed", { completed: false });
    }

    const { from, to } = createdRange({ createdFrom, createdTo });
    if (from) qb.andWhere("u.createdAt >= :createdFrom", { createdFrom: from });
    if (to) qb.andWhere("u.createdAt <= :createdTo", { createdTo: to });

    qb.orderBy(sortCol, sortDir).skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        sort,
        order: sortDir,
      },
    };
  }
}
