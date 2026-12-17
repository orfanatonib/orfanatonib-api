import {
  Exclude,
  Expose,
  Transform,
  Type,
  plainToInstance,
} from "class-transformer";
import { MemberProfileEntity } from "../entities/member-profile.entity/member-profile.entity";

@Exclude()
class ProfileImageMiniDto {
  @Expose() id!: string;
  @Expose() url!: string;
  @Expose() title!: string;
  @Expose() description!: string;
  @Expose() uploadType!: string;
  @Expose() mediaType!: string;
  @Expose() isLocalFile!: boolean;
}

@Exclude()
export class MemberSimpleListDto {
  @Expose()
  @Transform(({ obj }: { obj: MemberProfileEntity }) => obj.id)
  memberProfileId!: string;

  @Expose()
  @Transform(
    ({ obj }: { obj: MemberProfileEntity }) =>
      obj.user?.name || obj.user?.email || "—",
  )
  name!: string;

  @Expose()
  @Type(() => ProfileImageMiniDto)
  @Transform(
    ({ obj }: { obj: MemberProfileEntity }) => obj.user?.imageProfile || null,
  )
  imageProfile?: ProfileImageMiniDto | null;

  @Expose()
  @Transform(({ obj }: { obj: MemberProfileEntity }) => !!obj.team)
  vinculado!: boolean;
}

export const toMemberSimple = (
  entity: MemberProfileEntity,
): MemberSimpleListDto =>
  plainToInstance(MemberSimpleListDto, entity, {
    excludeExtraneousValues: true,
  });
