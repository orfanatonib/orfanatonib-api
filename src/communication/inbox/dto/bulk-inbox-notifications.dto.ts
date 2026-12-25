import {
  IsArray,
  ArrayNotEmpty,
  ArrayMaxSize,
  IsUUID,
  IsBoolean,
} from "class-validator";
import { InboxSummaryResponseDto } from "./inbox-notification-response.dto";
export class BulkInboxIdsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID("4", { each: true })
  ids: string[];
}
export class BulkInboxReadStatusDto extends BulkInboxIdsDto {
  @IsBoolean() read: boolean;
}
export class InboxDeleteResponseDto {
  deletedCount: number;
  summary: InboxSummaryResponseDto;
}
