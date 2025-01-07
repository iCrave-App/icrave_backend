import { IsBooleanString, IsOptional } from 'class-validator';
import { IFilterDto } from 'src/common/dto/filter.dto';

export class GetNotificationsDto extends IFilterDto {
  @IsBooleanString()
  @IsOptional()
  read: boolean;
}
