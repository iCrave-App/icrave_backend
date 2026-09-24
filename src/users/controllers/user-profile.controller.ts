import { Body, Controller, Delete, Get, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { FileSystemStoredFile, FormDataRequest } from 'nestjs-form-data';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { GetOnboardingQuestionDto, GetPhysicalAppearanceDto, UpdateLocationDto, UpdateUserProfileDto, UploadVerificationSelfieDto, UploadVoiceBioDto } from '../dto';
import { CompleteUserProfileDto } from '../dto/complete-user-profile.dto';
import { AccountType } from '../enums/account-type.enum';
import { UserDocument } from '../schemas/user.schema';
import { UserProfileService } from '../services';

@Controller('users/profile')
export class UserProfileController {
  constructor(
    private readonly userProfileService: UserProfileService,
  ) {}

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("setup")
  @FormDataRequest({ storage: FileSystemStoredFile })
  async completeUserProfile(
    @CurrentUser() user: UserDocument, 
    @Body() data: CompleteUserProfileDto
  ) {
    const response = await this.userProfileService.completeUserProfile(user, data)
    return new SuccessResponse('User Profile Completed Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Patch("update")
  @FormDataRequest({ storage: FileSystemStoredFile })
  async updateUserProfile(
    @CurrentUser() user: UserDocument, 
    @Body() data: UpdateUserProfileDto
  ) {
    const response = await this.userProfileService.updateUserProfile(user, data)
    return new SuccessResponse('User Profile Updated Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("/interests")
  async getInterests() {
    const profile = await this.userProfileService.getInterests();
    return new SuccessResponse('Interests Fetched Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("/physical-appearances")
  async getPhysicalAppearances(@Query() payload: GetPhysicalAppearanceDto) {
    const result = await this.userProfileService.getPhysicalAppearances(payload);
    return new SuccessResponse('Physical Appearances Fetched Successfully', result);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("/onboarding-questions")
  async getOnboardingQuestions(@Query() payload: GetOnboardingQuestionDto) {
    const profile = await this.userProfileService.getOnboardingQuestions(payload);
    return new SuccessResponse('Onboarding Questions Fetched Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Patch("/location")
  async updateLocation(@CurrentUser() user: UserDocument, @Body() payload: UpdateLocationDto) {
    await this.userProfileService.updateLocation(user, payload)
    return new SuccessResponse('Location Updated Successfully');
  }

  @Post("/seed")
  async seedData() {
    // const profile = await this.userProfileService.seedDummyData()
    return new SuccessResponse('Data Seeded Successfully');
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("verify-liveliness")
  @FormDataRequest({ storage: FileSystemStoredFile })
  async uploadVerificationSelfie(
    @CurrentUser() user: UserDocument,
    @Body() payload: UploadVerificationSelfieDto
  ) {
    const response = await this.userProfileService.uploadVerificationSelfie(user, payload.image);
    return new SuccessResponse('Verification Selfie Uploaded Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("voice-bio")
  @FormDataRequest({ storage: FileSystemStoredFile })
  async uploadVoiceBio(
    @CurrentUser() user: UserDocument,
    @Body() payload: UploadVoiceBioDto
  ) {
    const duration = payload.duration ? parseInt(payload.duration, 10) : 0;
    const response = await this.userProfileService.uploadVoiceBio(user, payload.file, duration);
    return new SuccessResponse('Voice Bio Uploaded Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Delete("voice-bio")
  async deleteVoiceBio(
    @CurrentUser() user: UserDocument,
  ) {
    const response = await this.userProfileService.deleteVoiceBio(user);
    return new SuccessResponse('Voice Bio Deleted Successfully', response);
  }
}

