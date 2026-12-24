import { MongoDataSource } from 'apollo-datasource-mongodb';
import type { Collection, Document } from 'mongodb';
import type { TransactionSortOrder, UserSettings } from '../types.js';

interface UserSettingsDocument extends Document {
  _id: string;
  transactionSortOrder: TransactionSortOrder;
}

const DEFAULT_TRANSACTION_SORT_ORDER: TransactionSortOrder =
  'OLDEST_TO_NEWEST';

class UserSettingsDataSource extends MongoDataSource<UserSettingsDocument> {
  constructor({
    modelOrCollection,
  }: {
    modelOrCollection: Collection<UserSettingsDocument>;
  }) {
    super({ modelOrCollection });
  }

  async getUserSettings(userId: string): Promise<UserSettings> {
    const settings = await this.collection.findOne({ _id: userId });

    return {
      userId,
      transactionSortOrder:
        settings?.transactionSortOrder ?? DEFAULT_TRANSACTION_SORT_ORDER,
    };
  }

  async updateUserSettings(
    userId: string,
    transactionSortOrder: TransactionSortOrder,
  ): Promise<UserSettings> {
    await this.collection.updateOne(
      { _id: userId },
      { $set: { transactionSortOrder } },
      { upsert: true },
    );

    return this.getUserSettings(userId);
  }
}

export default UserSettingsDataSource;
