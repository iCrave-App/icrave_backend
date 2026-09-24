import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { InteractionType } from "../enums";

export class InteractWithPotentialMatchDto {
  @IsNotEmpty()
  @IsMongoId()
  targetUserId: string;

  @IsNotEmpty()
  @IsEnum(InteractionType)
  interactionType: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  comment?: string;
}