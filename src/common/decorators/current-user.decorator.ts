import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserDocument } from 'src/users/schemas/user.schema';

export const getCurrentUserByContext = (
  context: ExecutionContext,
): UserDocument => {
  const request = context.switchToHttp().getRequest();
  return request.isAuthenticated() ? request.user : undefined;
};

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    getCurrentUserByContext(context),
);
