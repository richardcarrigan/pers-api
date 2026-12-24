import { MongoDataSource } from 'apollo-datasource-mongodb';
import type { Collection, Document } from 'mongodb';
import { ObjectId } from 'mongodb';
import type { Transaction } from '../types.js';

interface AccountDocument extends Document {
  _id?: ObjectId;
  name: string;
  balance: number;
  userId: string;
  transactions: Transaction[];
}

class Accounts extends MongoDataSource<AccountDocument> {
  constructor({
    modelOrCollection,
  }: {
    modelOrCollection: Collection<AccountDocument>;
  }) {
    super({ modelOrCollection });
  }

  // Create methods
  async addAccount(
    name: string,
    balance: number,
    userId: string,
  ): Promise<AccountDocument> {
    const result = await this.collection.insertOne({
      name,
      balance,
      userId,
      transactions: [],
    });
    return (await this.findOneById(result.insertedId.toString())) ?? {
      _id: result.insertedId,
      name,
      balance,
      userId,
      transactions: [],
    };
  }

  // Read methods
  async getAccounts(userId: string): Promise<AccountDocument[]> {
    const result = await this.findByFields({ userId });
    return result.filter(
      (account): account is AccountDocument => account != null,
    );
  }

  async getAccount(
    accountId: string,
    userId: string,
  ): Promise<AccountDocument | null> {
    const documents = await this.findByFields({ _id: accountId, userId });
    return documents[0] ?? null;
  }

  // Update methods
  async updateAccount(
    accountId: string,
    name: string,
    balance: number,
    transactions: Transaction[],
  ): Promise<AccountDocument | null> {
    await this.deleteFromCacheById(accountId);
    await this.collection.updateOne(
      { _id: new ObjectId(accountId) },
      {
        $set: {
          name,
          balance,
          transactions,
        },
      },
    );
    return (await this.findOneById(accountId)) ?? null;
  }

  // Delete methods
  async deleteAccount(accountId: string): Promise<{ _id: string }> {
    await this.collection.deleteOne({ _id: new ObjectId(accountId) });
    await this.deleteFromCacheById(accountId);
    return { _id: accountId };
  }
}

export default Accounts;
