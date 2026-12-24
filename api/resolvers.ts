import type { Transaction, TransactionSortOrder } from './types.js';
import type { GraphQLContext } from './index.js';

interface ResolverArgs {
  userId?: string;
  id?: string;
  name?: string;
  balance?: number;
  accountId?: string;
  transactions?: Transaction[];
  transactionSortOrder?: TransactionSortOrder;
}

type Resolver = (
  parent: unknown,
  args: ResolverArgs,
  context: GraphQLContext,
) => unknown;

interface ResolverMap {
  [resolverType: string]: Record<string, Resolver>;
  Query: Record<string, Resolver>;
  Mutation: Record<string, Resolver>;
}

const resolvers: ResolverMap = {
  Query: {
    // returns an array of Accounts
    accounts: (_parent, { userId }, { dataSources }) => {
      if (!dataSources?.accounts) {
        throw new Error('Accounts data source is unavailable');
      }
      return dataSources.accounts.getAccounts(userId as string);
    },
    // returns a single account, provided the account's ID
    account: (_parent, { id, userId }, { dataSources }) => {
      if (!dataSources?.accounts) {
        throw new Error('Accounts data source is unavailable');
      }
      return dataSources.accounts.getAccount(id as string, userId as string);
    },
    userSettings: (_parent, { userId }, { dataSources }) => {
      if (!dataSources?.userSettings) {
        throw new Error('User settings data source is unavailable');
      }
      return dataSources.userSettings.getUserSettings(userId as string);
    },
  },
  Mutation: {
    addAccount: (_parent, { name, balance, userId }, { dataSources }) => {
      if (!dataSources?.accounts) {
        throw new Error('Accounts data source is unavailable');
      }
      return dataSources.accounts.addAccount(
        name as string,
        balance as number,
        userId as string,
      );
    },
    updateAccount: (
      _parent,
      { accountId, name, balance, transactions },
      { dataSources },
    ) => {
      if (!dataSources?.accounts) {
        throw new Error('Accounts data source is unavailable');
      }
      return dataSources.accounts.updateAccount(
        accountId as string,
        name as string,
        balance as number,
        transactions as Transaction[],
      );
    },
    updateUserSettings: (
      _parent,
      { userId, transactionSortOrder },
      { dataSources },
    ) => {
      if (!dataSources?.userSettings) {
        throw new Error('User settings data source is unavailable');
      }
      return dataSources.userSettings.updateUserSettings(
        userId as string,
        transactionSortOrder as TransactionSortOrder,
      );
    },
    deleteAccount: async (_parent, { accountId }, { dataSources }) => {
      if (!dataSources?.accounts) {
        throw new Error('Accounts data source is unavailable');
      }
      return dataSources.accounts.deleteAccount(accountId as string);
    },
  }
};

export default resolvers;
