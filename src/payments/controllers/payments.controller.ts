import { Controller, Post, Get, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums';
import { UserDocument } from 'src/users/schemas';
import { PaymentsService } from '../services/payments.service';
import { VerifyGooglePlayPurchaseDto, VerifyAppStorePurchaseDto } from '../dto/verify-purchase.dto';

@ApiTags('Payments')
@Controller('payments')
@UseGuards(AccessTokenGuard)
@ApiBearerAuth('JWT-auth')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('verify/google-play')
  @Roles(AccountType.USER)
  @ApiOperation({ summary: 'Verify Google Play Store purchase' })
  @ApiResponse({ status: 200, description: 'Purchase verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid purchase' })
  async verifyGooglePlayPurchase(
    @CurrentUser() user: UserDocument,
    @Body() dto: VerifyGooglePlayPurchaseDto
  ) {
    const subscription = await this.paymentsService.verifyGooglePlayPurchase(
      user._id.toString(),
      dto
    );
    return new SuccessResponse('Google Play purchase verified successfully', subscription);
  }

  @Post('verify/app-store')
  @Roles(AccountType.USER)
  @ApiOperation({ summary: 'Verify App Store purchase' })
  @ApiResponse({ status: 200, description: 'Purchase verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid purchase' })
  async verifyAppStorePurchase(
    @CurrentUser() user: UserDocument,
    @Body() dto: VerifyAppStorePurchaseDto
  ) {
    const subscription = await this.paymentsService.verifyAppStorePurchase(
      user._id.toString(),
      dto
    );
    return new SuccessResponse('App Store purchase verified successfully', subscription);
  }

  @Get('subscriptions')
  @Roles(AccountType.USER)
  @ApiOperation({ summary: 'Get user subscriptions' })
  @ApiResponse({ status: 200, description: 'Subscriptions retrieved successfully' })
  async getUserSubscriptions(@CurrentUser() user: UserDocument) {
    const subscriptions = await this.paymentsService.getUserSubscriptions(user._id.toString());
    return new SuccessResponse('Subscriptions retrieved successfully', subscriptions);
  }

  @Get('subscription/active')
  @Roles(AccountType.USER)
  @ApiOperation({ summary: 'Get active subscription' })
  @ApiResponse({ status: 200, description: 'Active subscription retrieved' })
  async getActiveSubscription(@CurrentUser() user: UserDocument) {
    const subscription = await this.paymentsService.getActiveSubscription(user._id.toString());
    return new SuccessResponse('Active subscription retrieved', subscription);
  }

  @Patch('subscription/:id/cancel')
  @Roles(AccountType.USER)
  @ApiOperation({ summary: 'Cancel subscription' })
  @ApiResponse({ status: 200, description: 'Subscription cancelled successfully' })
  async cancelSubscription(
    @CurrentUser() user: UserDocument,
    @Param('id') subscriptionId: string,
    @Body('reason') reason?: string
  ) {
    const subscription = await this.paymentsService.cancelSubscription(
      user._id.toString(),
      subscriptionId,
      reason
    );
    return new SuccessResponse('Subscription cancelled successfully', subscription);
  }

  @Get('admin/stats')
  @Roles(AccountType.ADMIN)
  @ApiOperation({ summary: 'Get subscription statistics (Admin only)' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  async getSubscriptionStats() {
    const stats = await this.paymentsService.getSubscriptionStats();
    return new SuccessResponse('Statistics retrieved successfully', stats);
  }
}