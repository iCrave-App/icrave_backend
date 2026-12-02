import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { UserDocument } from 'src/users/schemas/user.schema';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { StripeService } from './stripe.service';

@Controller('payments/stripe')
export class PaymentsController {
  constructor(private readonly stripeService: StripeService) {}

  @Get('config')
  getStripeConfig() {
    return new SuccessResponse(
      'Stripe configuration fetched',
      this.stripeService.getPublicConfig(),
    );
  }

  @UseGuards(AccessTokenGuard)
  @Post('checkout-session')
  async createCheckoutSession(
    @CurrentUser() user: UserDocument,
    @Body() dto: CreateCheckoutSessionDto,
  ) {
    const result = await this.stripeService.createCheckoutSession(user, dto);
    return new SuccessResponse('Stripe checkout session created', result);
  }

  @HttpCode(200)
  @Post('webhook')
  async handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    return this.stripeService.handleWebhookEvent(rawBody, signature);
  }
}
