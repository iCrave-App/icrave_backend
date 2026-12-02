import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const RATE_LIMIT_KEY = 'rate_limit_options';

export interface RateLimitOptions {
  /** Maximum requests allowed within the window */
  limit: number;
  /** Time window in seconds */
  ttlSeconds: number;
  /** Optional custom key prefix (e.g., 'otp') */
  keyPrefix?: string;
}

export const RateLimit = (options: RateLimitOptions) =>
  SetMetadata(RATE_LIMIT_KEY, options);

interface Bucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();
  private lastCleanup = Date.now();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const ip =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      request.ip ||
      request.socket?.remoteAddress ||
      'unknown';

    // Include phoneNumber or email in key for auth/OTP endpoints to stop targeted pumping
    const targetIdentity =
      request.body?.phoneNumber ||
      request.body?.email ||
      '';
    const prefix = options.keyPrefix || context.getHandler().name;
    const key = `${prefix}:${ip}${targetIdentity ? ':' + targetIdentity : ''}`;

    const now = Date.now();
    this.cleanupExpired(now);

    const windowMs = options.ttlSeconds * 1000;
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      response?.setHeader?.('X-RateLimit-Limit', String(options.limit));
      response?.setHeader?.('X-RateLimit-Remaining', String(options.limit - 1));
      return true;
    }

    if (existing.count >= options.limit) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      response?.setHeader?.('Retry-After', String(retryAfterSec));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: `Too many requests. Please try again in ${retryAfterSec} seconds.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    existing.count += 1;
    response?.setHeader?.('X-RateLimit-Limit', String(options.limit));
    response?.setHeader?.(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.limit - existing.count)),
    );
    return true;
  }

  private cleanupExpired(now: number) {
    // Prune stale buckets every 5 minutes to prevent unbounded memory growth
    if (now - this.lastCleanup < 5 * 60 * 1000) return;
    this.lastCleanup = now;
    for (const [k, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(k);
      }
    }
  }
}
