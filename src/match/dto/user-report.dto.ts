import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { ReportReason } from "../enums";

export class UserReportDto {
  @IsNotEmpty()
  @IsMongoId()
  targetUserId: string;

  @IsNotEmpty()
  @IsEnum(ReportReason)
  reason: ReportReason;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
