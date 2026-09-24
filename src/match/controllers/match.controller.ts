import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums';
import { UserDocument } from 'src/users/schemas';
import { AdminMatchUsersDto, FindMatchesDto, InteractWithPotentialMatchDto, UserBlockDto, UserReportDto, UserUnmatchDto } from '../dto';
import { MatchService } from '../services';

@Controller('match')
export class MatchController {
  constructor(
    private readonly matchService: MatchService,
  ) { }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("/potentials")
  async findMatches(
    @CurrentUser() user: UserDocument,
    @Query() payload: FindMatchesDto) {
    const profile = await this.matchService.findMatches(user, payload);
    return new SuccessResponse('Potential Matches Fetched Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("/inbound-likes")
  async getInboundLikes(
    @CurrentUser() user: UserDocument,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    const response = await this.matchService.getInboundLikes(user, pageNum, limitNum);
    return new SuccessResponse('Inbound Likes Fetched Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("/interact")
  async handleUserInteraction(@CurrentUser() user: UserDocument, @Body() payload: InteractWithPotentialMatchDto) {
    const response = await this.matchService.handleUserInteraction(user, payload)
    return new SuccessResponse('Interacted With Potential Match Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("/block")
  async blockUser(@CurrentUser() user: UserDocument, @Body() payload: UserBlockDto) {
    const response = await this.matchService.toggleUserBlock(user, payload)
    return new SuccessResponse(response.message);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("/report")
  async reportMatch(@CurrentUser() user: UserDocument, @Body() payload: UserReportDto) {
    const response = await this.matchService.reportMatch(user, payload)
    return new SuccessResponse(response.message, response.report);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("/unmatch")
  async unmatchUser(@CurrentUser() user: UserDocument, @Body() payload: UserUnmatchDto) {
    const response = await this.matchService.unmatchUser(user, payload.targetUserId);
    return new SuccessResponse(response.message);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  @Post("/admin/match-users")
  async adminMatchUsers(@Body() payload: AdminMatchUsersDto) {
    const response = await this.matchService.adminMatchUsers(payload.userId1, payload.userId2);
    return new SuccessResponse(response.message);
  }
}
