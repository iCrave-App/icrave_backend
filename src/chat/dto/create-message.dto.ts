import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class CreateMessageDto {
  @IsString()
  @IsNotEmpty()
  message: string; 

  @IsOptional()
  @IsNotEmpty()
  imageUrl?: string; 
}

