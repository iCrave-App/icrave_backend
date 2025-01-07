import { AccountType } from 'src/users/enums/account-type.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  accountType: AccountType;
}
