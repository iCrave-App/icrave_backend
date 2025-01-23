import { IsEnum, IsMongoId, IsNotEmpty, IsNumber, IsOptional, Max, Min } from "class-validator";
import { InteractionType } from "../enums";

export class InteractWithPotentialMatchDto {
  @IsNotEmpty()
  @IsMongoId()
  targetUserId: string;

  @IsNotEmpty()
  @IsEnum(InteractionType)
  interactionType: string;
}