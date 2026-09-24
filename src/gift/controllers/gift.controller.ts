import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { RolesGuard } from 'src/common/guards/role.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums/account-type.enum';
import { UserDocument } from 'src/users/schemas/user.schema';
import { GiftService } from '../services/gift.service';
import { SendGiftDto } from '../dto/send-gift.dto';
import { TopUpCoinsDto } from '../dto/topup-coins.dto';

@Controller('gifts')
export class GiftController {
  constructor(private readonly giftService: GiftService) {}

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get('catalog')
  async getCatalog() {
    const catalog = this.giftService.getCatalog();
    return new SuccessResponse('Gifts catalog retrieved successfully', catalog);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get('wallet')
  async getWallet(@CurrentUser() user: UserDocument) {
    const wallet = await this.giftService.getWallet(user._id.toString());
    return new SuccessResponse('Wallet retrieved successfully', wallet);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Post('send')
  async sendGift(
    @CurrentUser() user: UserDocument,
    @Body() dto: SendGiftDto,
  ) {
    const result = await this.giftService.sendGift(user, dto);
    return new SuccessResponse('Gift sent successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Post('top-up')
  async topUpCoins(
    @CurrentUser() user: UserDocument,
    @Body() dto: TopUpCoinsDto,
  ) {
    const result = await this.giftService.topUpCoins(user._id.toString(), dto);
    return new SuccessResponse('Coins topped up successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get('room/:roomId')
  async getRoomGifts(@Param('roomId') roomId: string) {
    const gifts = await this.giftService.getRoomGifts(roomId);
    return new SuccessResponse('Room gifts retrieved successfully', gifts);
  }
}
