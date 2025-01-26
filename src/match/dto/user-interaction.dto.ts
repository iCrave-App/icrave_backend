import { IsEnum, IsMongoId, IsNotEmpty } from "class-validator";
import { InteractionType } from "../enums";

export class InteractWithPotentialMatchDto {
  @IsNotEmpty()
  @IsMongoId()
  targetUserId: string;

  @IsNotEmpty()
  @IsEnum(InteractionType)
  interactionType: string;
}