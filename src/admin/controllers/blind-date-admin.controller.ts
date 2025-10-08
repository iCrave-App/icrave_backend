import { Controller, Get, Post, Body, UseGuards, Query } from '@nestjs/common';
import { AccessTokenGuard } from '../../common/guards/accessToken.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AccountType } from '../../users/enums/account-type.enum';
import { SuccessResponse } from '../../common/helpers/SuccessResponse';
import { BlindDateAdminService } from '../services/blind-date-admin.service';

@Controller('admin/blind-dates')
@UseGuards(AccessTokenGuard)
@Roles(AccountType.ADMIN)
export class BlindDateAdminController {
  constructor(private readonly blindDateAdminService: BlindDateAdminService) {}

  @Get('pending')
  async getPendingMatches(@Query() query: any) {
    const matches = await this.blindDateAdminService.getPendingMatches(query);
    return new SuccessResponse('Pending matches fetched successfully', matches);
  }

  @Get('recent')
  async getRecentMatches(@Query() query: any) {
    const matches = await this.blindDateAdminService.getRecentMatches(query);
    return new SuccessResponse('Recent matches fetched successfully', matches);
  }

  @Post('create-match')
  async createManualMatch(@Body() body: { user1Id: string; user2Id: string; reason?: string }) {
    const match = await this.blindDateAdminService.createManualMatch(body);
    return new SuccessResponse('Match created successfully', match);
  }

  @Get('stats')
  async getBlindDateStats() {
    const stats = await this.blindDateAdminService.getBlindDateStats();
    return new SuccessResponse('Blind date stats fetched successfully', stats);
  }
}