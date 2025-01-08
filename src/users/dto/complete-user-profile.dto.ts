import { ArrayMinSize, IsArray, IsDateString, IsEmail, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { Gender } from "../enums";

export class CompleteUserProfileDto {
  // @IsNotEmpty()
  // @IsArray()
  // @ArrayMinSize(1)
  // @ValidateNested({ each: true })
  // @Type(() => CourseDto)
  // courses: CourseDto[];

  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  objective: string;

  @IsNotEmpty()
  @IsNumber()
  preferredDistance: number;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsEnum(Gender)
  @IsNotEmpty()
  gender: Gender;

  @IsDateString()
  @IsNotEmpty()
  dob: string;
} 