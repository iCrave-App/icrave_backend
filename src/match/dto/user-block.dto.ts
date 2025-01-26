import { IsMongoId, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class UserBlockDto {
  @IsNotEmpty()
  @IsMongoId()
  targetUserId: string;

  @IsOptional()
  @IsString()
  reason: string;
}