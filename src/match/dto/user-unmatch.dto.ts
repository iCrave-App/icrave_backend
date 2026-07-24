import { IsMongoId, IsNotEmpty } from "class-validator";

export class UserUnmatchDto {
  @IsNotEmpty()
  @IsMongoId()
  targetUserId: string;
}
