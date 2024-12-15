import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class AccessTokenGuard extends AuthGuard('jwt') {
  private roles: string[] = [];

  constructor(
    private readonly reflector: Reflector
  ) {
    super();
  }

  canActivate(context: ExecutionContext) {
    try {
      const roles = this.reflector.get(ROLES_KEY, context.getHandler());
      if(roles) {
        context.switchToHttp().getRequest().role = roles;
        this.roles = roles;
      }
      
      return super.canActivate(context);
    } catch (error) {
      return false;
    }
  }

  handleRequest(err, user, info) {
    if(this.roles.length === 0 && user) return user;

    const isAllowed = this.roles?.includes(user?.accountType);

    if (err || !user || !isAllowed) {
      throw err || new UnauthorizedException();
    }

    return user;
  }
}
