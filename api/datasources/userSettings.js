import { MongoDataSource } from 'apollo-datasource-mongodb';

const DEFAULT_TRANSACTION_SORT_ORDER = 'OLDEST_TO_NEWEST';

class UserSettings extends MongoDataSource {
  async getUserSettings(userId) {
    const settings = await this.collection.findOne({ _id: userId });

    return {
      userId,
      transactionSortOrder:
        settings?.transactionSortOrder ?? DEFAULT_TRANSACTION_SORT_ORDER,
    };
  }

  async updateUserSettings(userId, transactionSortOrder) {
    await this.collection.updateOne(
      { _id: userId },
      { $set: { transactionSortOrder } },
      { upsert: true },
    );

    return this.getUserSettings(userId);
  }
}

export default UserSettings;
