import { IsMongoId, IsNotEmpty } from "class-validator";

export class AdminMatchUsersDto {
  @IsNotEmpty()
  @IsMongoId()
  userId1: string;

  @IsNotEmpty()
  @IsMongoId()
  userId2: string;
}
