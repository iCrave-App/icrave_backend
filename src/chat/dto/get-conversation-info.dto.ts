import { IsNotEmpty, IsOptional } from 'class-validator';

export class GetConversationInfoDto {
  @IsNotEmpty()
  userId: string; 
}

