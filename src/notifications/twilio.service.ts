import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class TwilioService {
  private readonly logger = new Logger(TwilioService.name);
  private readonly accountSid: string;
  private readonly authToken: string;
  private readonly verifyServiceSid: string;
  private readonly fromNumber: string;
  private readonly senderId: string;
  private readonly whatsappCountries: string[];
  private readonly isProd: boolean;

  constructor(private readonly configService: ConfigService) {
    this.accountSid = this.configService.get<string>('twilio.accountSid') || '';
    this.authToken = this.configService.get<string>('twilio.authToken') || '';
    this.verifyServiceSid = this.configService.get<string>('twilio.verifyServiceSid') || '';
    this.fromNumber = this.configService.get<string>('twilio.fromNumber') || '';
    this.senderId = this.configService.get<string>('twilio.senderId') || 'iCrave';
    this.whatsappCountries = this.configService.get<string[]>('twilio.preferWhatsAppForCountries') || [];
    this.isProd = (this.configService.get<string>('environment') || 'development') === 'production';
  }

  public isConfigured(): boolean {
    return Boolean(this.accountSid && this.authToken);
  }

  public isVerifyEnabled(): boolean {
    return Boolean(this.isConfigured() && this.verifyServiceSid);
  }

  private getAuthHeader(): string {
    const encoded = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');
    return `Basic ${encoded}`;
  }

  /**
   * Formats phone number into strict E.164 format (+<countryCode><number>)
   */
  public normalizeE164(phoneNumber: string): string {
    const cleaned = phoneNumber.replace(/[^\d+]/g, '');
    return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
  }

  /**
   * Sends a verification OTP via Twilio Verify (preferred) or Programmable SMS.
   */
  public async sendVerificationOtp(
    rawPhoneNumber: string,
    otpCode: string,
    countryCode?: string,
  ): Promise<{ provider: string; channel: string; sent: boolean }> {
    const to = this.normalizeE164(rawPhoneNumber);

    if (!this.isConfigured()) {
      if (this.isProd) {
        this.logger.error(
          `Twilio credentials are missing in production — cannot deliver OTP to ${to.slice(0, 6)}****`,
        );
      } else {
        this.logger.warn(
          `[DEV MODE] Twilio not configured. OTP for ${to}: ${otpCode}`,
        );
      }
      return { provider: 'none', channel: 'log', sent: false };
    }

    // Mode 1: Twilio Verify API (includes Fraud Guard & automatic carrier routing)
    if (this.verifyServiceSid) {
      const normalizedCountry = (countryCode || '').replace(/^\+/, '');
      const preferWhatsApp =
        normalizedCountry &&
        this.whatsappCountries.some((c) => c.replace(/^\+/, '') === normalizedCountry);

      const channel = preferWhatsApp ? 'whatsapp' : 'sms';

      try {
        await this.triggerTwilioVerify(to, channel);
        this.logger.log(`Twilio Verify OTP dispatched via ${channel} to ${to.slice(0, 6)}****`);
        return { provider: 'twilio_verify', channel, sent: true };
      } catch (err: any) {
        // Automatic fallback from WhatsApp -> SMS if user isn't on WhatsApp
        if (channel === 'whatsapp') {
          this.logger.warn(
            `Twilio Verify WhatsApp failed for ${to.slice(0, 6)}**** (${err.message}), falling back to SMS`,
          );
          await this.triggerTwilioVerify(to, 'sms');
          return { provider: 'twilio_verify', channel: 'sms', sent: true };
        }
        this.logger.error(`Twilio Verify send error: ${err?.response?.data?.message || err.message}`);
        throw err;
      }
    }

    // Mode 2: Twilio Programmable SMS API
    const from = this.fromNumber || this.senderId;
    const body = `Your iCrave verification code is ${otpCode}. It expires in 10 minutes. Do not share this code with anyone.`;

    const params = new URLSearchParams();
    params.append('To', to);
    params.append('From', from);
    params.append('Body', body);

    try {
      await axios.post(
        `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`,
        params.toString(),
        {
          headers: {
            Authorization: this.getAuthHeader(),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 10000,
        },
      );
      this.logger.log(`Twilio SMS OTP sent to ${to.slice(0, 6)}****`);
      return { provider: 'twilio_sms', channel: 'sms', sent: true };
    } catch (err: any) {
      this.logger.error(`Twilio SMS error: ${err?.response?.data?.message || err.message}`);
      throw err;
    }
  }

  private async triggerTwilioVerify(to: string, channel: 'sms' | 'whatsapp') {
    const params = new URLSearchParams();
    params.append('To', to);
    params.append('Channel', channel);

    await axios.post(
      `https://verify.twilio.com/v2/Services/${this.verifyServiceSid}/Verifications`,
      params.toString(),
      {
        headers: {
          Authorization: this.getAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 10000,
      },
    );
  }

  /**
   * Checks a user-submitted OTP code against Twilio Verify API.
   */
  public async checkVerifyOtp(rawPhoneNumber: string, code: string): Promise<boolean> {
    if (!this.isVerifyEnabled()) {
      return false;
    }

    const to = this.normalizeE164(rawPhoneNumber);
    const params = new URLSearchParams();
    params.append('To', to);
    params.append('Code', code);

    try {
      const response = await axios.post(
        `https://verify.twilio.com/v2/Services/${this.verifyServiceSid}/VerificationCheck`,
        params.toString(),
        {
          headers: {
            Authorization: this.getAuthHeader(),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 10000,
        },
      );
      return response.data?.status === 'approved';
    } catch (err: any) {
      this.logger.warn(`Twilio Verify check failed: ${err?.response?.data?.message || err.message}`);
      return false;
    }
  }
}
