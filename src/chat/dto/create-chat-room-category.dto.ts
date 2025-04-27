import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";

export class CreateChatRoomCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(50)
  name: string;

  @IsString()
  @MaxLength(200)
  description?: string;
}