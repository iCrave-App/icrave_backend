import { IsMongoId, IsOptional } from "class-validator";
import { IFilterDto } from "src/common/dto";

export class GetChatRoomsDto extends IFilterDto {
  @IsOptional()
  @IsMongoId()
  categoryId?: string;

  @IsOptional()
  @IsMongoId()
  roomId?: string;

  @IsOptional()
  @IsMongoId()
  membershipId?: string;

  @IsOptional()
  category?: string;

  @IsOptional()
  search?: string;
}