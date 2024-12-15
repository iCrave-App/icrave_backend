import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { UserDocument } from 'src/users/schemas/user.schema';
import { getCurrentUserByContext } from '../decorators/current-user.decorator';
import { getRoles } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const user: UserDocument = getCurrentUserByContext(context);
    if (!user) throw new UnauthorizedException();
    const roles = getRoles(context, this.reflector);
    if (!roles) return true;
    return roles.includes(user.accountType);
  }
}
