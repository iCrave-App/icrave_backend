import { Injectable } from '@nestjs/common';
import * as mongoose from 'mongoose';
import { InjectConnection } from '@nestjs/mongoose';

@Injectable()
export class TransactionHelperService {
  constructor(
    @InjectConnection() private readonly connection: mongoose.Connection,
  ) {}

  async runTransaction(
    callback: (session: mongoose.ClientSession) => Promise<any>,
  ) {
    const session = await this.connection.startSession();

    session.startTransaction();

    try {
      const result = await callback(session);

      await session.commitTransaction();

      return result;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }
}
