import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums';
import { UserDocument } from 'src/users/schemas';
import { FindMatchesDto, InteractWithPotentialMatchDto, UserBlockDto} from '../dto';
import { MatchService } from '../services';

@ApiTags('Match')
@ApiBearerAuth()
@Controller('match')
export class MatchController {
  constructor(
    private readonly matchService: MatchService,
  ) {}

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

  @ApiOperation({ summary: 'Get users who liked me' })
  @ApiResponse({ status: 200, description: 'Users who liked you fetched successfully' })
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("/liked-me")
  async getUsersWhoLikedMe(
    @CurrentUser() user: UserDocument,
    @Query() payload: FindMatchesDto) {
    const users = await this.matchService.getUsersWhoLikedMe(user, payload);
    return new SuccessResponse('Users who liked you fetched successfully', users);
  }

  @ApiOperation({ summary: 'Get users I liked' })
  @ApiResponse({ status: 200, description: 'Users you liked fetched successfully' })
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("/i-liked")
  async getUsersILiked(
    @CurrentUser() user: UserDocument,
    @Query() payload: FindMatchesDto) {
    const users = await this.matchService.getUsersILiked(user, payload);
    return new SuccessResponse('Users you liked fetched successfully', users);
  }
}

