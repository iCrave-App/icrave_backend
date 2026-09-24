import { 
  Body, 
  Controller, 
  Get, 
  HttpCode, 
  Param, 
  Patch, 
  Post, 
  Put, 
  Query, 
  UseGuards 
} from '@nestjs/common';
import { 
  CreateBlindDateRequestDto,
  SelectBlindDateMatchDto,
  ProvideDateDetailsDto,
  RateBlindDateDto, 
  GetUserBlindatesDto
} from '../dto';
import { AccountType } from 'src/users/enums';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { UserDocument } from 'src/users/schemas';
import { BlindDateService } from '../services';

@Controller('blind-date')
export class BlindDateController {
  constructor(private readonly blindDateService: BlindDateService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async createBlindDateRequest(
    @Body() createDto: CreateBlindDateRequestDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.createBlindDateRequest(user, createDto);
    return new SuccessResponse('Blind date request created', result);
  }

  @Get()
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async getUserBlindDates(
    @CurrentUser() user: UserDocument,
    @Query('payload') payload: GetUserBlindatesDto,
  ) {
    const results = await this.blindDateService.getUserBlindDates(user, payload);
    return new SuccessResponse('Blind date requests retrieved', results);
  }

  @Get(':id')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async getBlindDateDetails(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.getBlindDateDetails(user, id);
    return new SuccessResponse('Blind date details retrieved', result);
  }

  @Patch(':id/view-match-profile')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async viewMatchProfile(
    @Param('id') id: string,
    @Body() selectDto: SelectBlindDateMatchDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.viewMatchProfile(user, id, selectDto.matchUserId);
    return new SuccessResponse('Match profile viewed', result);
  }

  @HttpCode(200)
  @Post(':id/select-match')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async selectMatch(
    @Param('id') id: string,
    @Body() selectDto: SelectBlindDateMatchDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.selectBlindDateMatch(user, id, selectDto);
    return new SuccessResponse('Match selected Successfully', result);
  }

  @Get(':id/profile/:userId')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async getBlindDateProfile(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.getBlindDateRequesterProfile(user, id, userId);
    return new SuccessResponse('Blind date profile retrieved', result);
  }

  @Patch(':id/accept')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async acceptRequest(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.respondToRequest(user, id, true);
    return new SuccessResponse('Blind date request accepted', result);
  }

  @Patch(':id/decline')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async declineRequest(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.respondToRequest(user, id, false);
    return new SuccessResponse('Blind date request declined', result);
  }

  @HttpCode(200)
  @Post(':id/provide-details')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async provideDateDetails(
    @Param('id') id: string,
    @Body() detailsDto: ProvideDateDetailsDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.provideDateDetails(user, id, detailsDto);
    return new SuccessResponse('Date details provided', result);
  }

  @Patch(':id/confirm-details')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async confirmDateDetails(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.confirmDateDetails(user, id, true);
    return new SuccessResponse('Date details confirmed', result);
  }

  @Patch(':id/reject-details')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async rejectDateDetails(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.confirmDateDetails(user, id, false);
    return new SuccessResponse('Date details rejected', result);
  }

  @Patch(':id/cancel')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async cancelBlindDate(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.cancelBlindDate(user, id);
    return new SuccessResponse('Blind date cancelled', result);
  }

  @Patch(':id/complete')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async completeBlindDate(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.completeBlindDate(id, user);
    return new SuccessResponse('Blind date completed', result);
  }

  @Post([':id/feedback', ':id/feedBack'])
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async submitFeedback(
    @Param('id') id: string,
    @Body() feedbackDto: RateBlindDateDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.submitFeedback(user, id, feedbackDto);
    return new SuccessResponse('Feedback submitted', result);
  }

  @HttpCode(200)
  @Post(':id/admin/assign-match/:matchId')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  async adminAssignMatch(
    @Param('id') id: string,
    @Param('matchId') matchId: string,
    @CurrentUser() admin: UserDocument,
  ) {
    const result = await this.blindDateService.adminAssignMatch(admin, id, matchId);
    return new SuccessResponse('Match assigned', result);
  }

  @Get(':id/suggested-venues')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async getSuggestedVenues(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.getSuggestedVenues(user, id);
    return new SuccessResponse('Suggested venues retrieved', result);
  }

  @Get('speed/rush-status')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  async getSpeedRushStatus() {
    const result = await this.blindDateService.getSpeedRushStatus();
    return new SuccessResponse('Speed date rush status retrieved', result);
  }

  @Get('speed/icebreakers')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  async getSpeedIcebreakers() {
    const result = this.blindDateService.getSpeedIcebreakers();
    return new SuccessResponse('Speed date icebreakers retrieved', result);
  }

  @Post('speed/queue')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async joinOrCheckSpeedQueue(
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.joinOrCheckSpeedQueue(user);
    return new SuccessResponse('Speed date queue checked', result);
  }

  @Post('speed/leave')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async leaveSpeedQueue(
    @CurrentUser() user: UserDocument,
  ) {
    await this.blindDateService.leaveSpeedQueue(user);
    return new SuccessResponse('Left speed date queue successfully');
  }

  @Post('speed/reveal')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async revealSpeedProfile(
    @Body('channelId') channelId: string,
    @Body('decision') decision: boolean,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.revealSpeedProfile(user, channelId, decision !== false);
    return new SuccessResponse('Profile reveal updated', result);
  }

  @Get('speed/session/:channelId')
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  async getSpeedSession(
    @Param('channelId') channelId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.blindDateService.getSpeedSession(user, channelId);
    return new SuccessResponse('Speed session details retrieved', result);
  }
}
