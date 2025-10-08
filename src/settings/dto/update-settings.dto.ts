import { IsBoolean, IsNumber, IsOptional, IsString, IsArray, Min, Max, IsIn } from 'class-validator';

export class UpdateNotificationSettingsDto {
  @IsOptional()
  @IsBoolean()
  pushNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  emailNotifications?: boolean;

  @IsOptional()
  pushNotificationTypes?: {
    newMatches?: boolean;
    messages?: boolean;
    messageLikes?: boolean;
    theRoom?: boolean;
    blindDate?: boolean;
    newLikes?: boolean;
    offersPromotions?: boolean;
  };

  @IsOptional()
  emailNotificationTypes?: {
    newMatches?: boolean;
    messages?: boolean;
    theRoom?: boolean;
    blindDate?: boolean;
    offersPromotions?: boolean;
  };
}

export class UpdatePrivacySettingsDto {
  @IsOptional()
  @IsBoolean()
  incognitoMode?: boolean;

  @IsOptional()
  @IsBoolean()
  showOnline?: boolean;

  @IsOptional()
  @IsBoolean()
  showDistance?: boolean;

  @IsOptional()
  @IsBoolean()
  showAge?: boolean;
}

export class UpdateSearchSettingsDto {
  @IsOptional()
  @IsNumber()
  @Min(18)
  @Max(100)
  minAge?: number;

  @IsOptional()
  @IsNumber()
  @Min(18)
  @Max(100)
  maxAge?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  searchRadius?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @IsIn(['male', 'female', 'other'], { each: true })
  interestedIn?: string[];
}

export class UpdateAppSettingsDto {
  @IsOptional()
  @IsString()
  @IsIn(['en', 'es', 'fr', 'de'])
  language?: string;

  @IsOptional()
  @IsString()
  @IsIn(['metric', 'imperial'])
  units?: string;

  @IsOptional()
  @IsBoolean()
  autoPlayVideos?: boolean;

  @IsOptional()
  @IsBoolean()
  soundEffects?: boolean;
}