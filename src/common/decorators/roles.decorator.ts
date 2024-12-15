import { ExecutionContext, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountType } from '../../users/enums';

export const ROLES_KEY = 'roles';

export const getRoles = (
  context: ExecutionContext,
  reflector: Reflector,
): AccountType[] | undefined => reflector.get(ROLES_KEY, context.getHandler());

export const Roles = (...roles: AccountType[]) => SetMetadata(ROLES_KEY, roles);
