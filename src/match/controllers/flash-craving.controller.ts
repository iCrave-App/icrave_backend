import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { RolesGuard } from 'src/common/guards/role.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums';
import { UserDocument } from 'src/users/schemas';
import { CreateFlashCravingDto, GetFlashCravingsDto, RespondFlashCravingDto } from '../dto/flash-craving.dto';
import { FlashCravingService } from '../services/flash-craving.service';

@Controller('flash-cravings')
export class FlashCravingController {
  constructor(private readonly flashCravingService: FlashCravingService) {}

  @Post()
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  async createCraving(
    @Body() dto: CreateFlashCravingDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.flashCravingService.createCraving(user, dto);
    return new SuccessResponse('Flash craving posted successfully! (Expires in 24 hours)', result);
  }

  @Get()
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  async getFeed(
    @Query() dto: GetFlashCravingsDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.flashCravingService.getFeed(user, dto);
    return new SuccessResponse('Flash cravings feed retrieved successfully', result);
  }

  @Get('my')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  async getMyCravings(
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.flashCravingService.getMyCravings(user);
    return new SuccessResponse('My flash cravings retrieved successfully', result);
  }

  @Get('admin/list')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.ADMIN)
  async adminGetCravings(
    @Query('page') page: number,
    @Query('limit') limit: number,
    @Query('category') category?: string,
    @Query('status') status?: string,
  ) {
    const result = await this.flashCravingService.adminGetCravings(page, limit, category, status);
    return new SuccessResponse('Admin flash cravings retrieved successfully', result);
  }

  @Post(':id/respond')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  async respondToCraving(
    @Param('id') id: string,
    @Body() dto: RespondFlashCravingDto,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.flashCravingService.respondToCraving(user, id, dto);
    return new SuccessResponse('Responded to flash craving successfully', result);
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  async deleteCraving(
    @Param('id') id: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.flashCravingService.deleteCraving(user, id);
    return new SuccessResponse('Flash craving deleted successfully', result);
  }
}
