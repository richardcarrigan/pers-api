import { ApolloServer } from '@apollo/server';
import { MongoClient, ObjectId } from 'mongodb';
import type { Collection, Document } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import Accounts from '../../../api/datasources/accounts.js';
import resolvers from '../../../api/resolvers.js';
import typeDefs from '../../../api/schema.js';
import type { Transaction } from '../../../api/types.js';
import type { GraphQLContext } from '../../../api/index.js';

interface TestAccount extends Document {
  _id: ObjectId;
  balance: number;
  name: string;
  userId: string;
  transactions: Transaction[];
}

export const GET_ACCOUNTS = `#graphql
  query GetAccounts($userId: String!) {
    accounts(userId: $userId) {
      _id
      balance
      name
    }
  }
`;

export const GET_ACCOUNT = `#graphql
  query GetAccount($id: ID!, $userId: String!) {
    account(id: $id, userId: $userId) {
      _id
      balance
      name
      transactions {
        startDate
        description
        amount
        type
      }
    }
  }
`;

export const ADD_ACCOUNT = `#graphql
  mutation AddAccount($name: String!, $balance: Float!, $userId: String!) {
    addAccount(name: $name, balance: $balance, userId: $userId) {
      _id
      balance
      name
      transactions {
        amount
        description
        startDate
        type
      }
    }
  }
`;

export const UPDATE_ACCOUNT = `#graphql
  mutation UpdateAccount(
    $accountId: ID!
    $name: String!
    $balance: Float!
    $transactions: [TransactionInput]!
  ) {
    updateAccount(
      accountId: $accountId
      name: $name
      balance: $balance
      transactions: $transactions
    ) {
      _id
      balance
      name
      transactions {
        amount
        description
        startDate
        type
      }
    }
  }
`;

export const DELETE_ACCOUNT = `#graphql
  mutation DeleteAccount($accountId: ID!) {
    deleteAccount(accountId: $accountId) {
      _id
    }
  }
`;

describe('Account Queries', () => {
  let accounts: Accounts;
  let client: MongoClient;
  let collection: Collection<TestAccount>;
  let mockAccounts: TestAccount[];
  let mongo: MongoMemoryServer;
  let server: ApolloServer<GraphQLContext>;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    client = new MongoClient(mongo.getUri());
    await client.connect();

    collection = client.db('test').collection<TestAccount>('accounts');
    server = new ApolloServer({ typeDefs, resolvers });
  });

  beforeEach(async () => {
    mockAccounts = [
      {
        _id: new ObjectId(),
        balance: 1000,
        name: 'Checking Account',
        userId: '1',
        transactions: [],
      },
      {
        _id: new ObjectId(),
        balance: 5000,
        name: 'Savings Account',
        userId: '1',
        transactions: [],
      },
    ];

    await collection.deleteMany({});
    await collection.insertMany(mockAccounts);

    // Use a fresh datasource each test to avoid datasource cache affecting results.
    accounts = new Accounts({ modelOrCollection: collection });

    server = new ApolloServer({ typeDefs, resolvers });
  });

  afterAll(async () => {
    await server.stop();
    await client.close();
    await mongo.stop();
  });

  it('fetches accounts for a user', async () => {
    const response = await server.executeOperation(
      {
        query: GET_ACCOUNTS,
        variables: { userId: '1' },
      },
      {
        contextValue: { dataSources: { accounts } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        accounts: mockAccounts.map(({ _id, balance, name }) => ({
          _id: _id.toString(),
          balance,
          name,
        })),
      });
    }
  });

  it('fetches a single account for a user', async () => {
    const response = await server.executeOperation(
      {
        query: GET_ACCOUNT,
        variables: { id: mockAccounts[0]._id.toString(), userId: '1' },
      },
      {
        contextValue: { dataSources: { accounts } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        account: {
          _id: mockAccounts[0]._id.toString(),
          balance: mockAccounts[0].balance,
          name: mockAccounts[0].name,
          transactions: mockAccounts[0].transactions,
        },
      });
    }
  });

  it('creates an account', async () => {
    const newAccount = {
      name: 'New Account',
      balance: 1000,
      userId: '1',
    };

    const response = await server.executeOperation(
      {
        query: ADD_ACCOUNT,
        variables: newAccount,
      },
      {
        // Inject mocked data sources or auth context
        contextValue: { dataSources: { accounts } },
      },
    );

    expect(response.body.kind).toBe('single');
    expect(response.body.singleResult.errors).toBeUndefined();
    expect(response.body.singleResult.data.addAccount.name).toEqual(
      newAccount.name,
    );
    expect(response.body.singleResult.data.addAccount.balance).toEqual(
      newAccount.balance,
    );
  });

  it('updates an account', async () => {
    const updatedAccount = {
      accountId: mockAccounts[0]._id.toString(),
      name: `${mockAccounts[0].name} Updated`,
      balance: mockAccounts[0].balance + 1000,
      userId: '1',
      transactions: mockAccounts[0].transactions,
    };

    const response = await server.executeOperation(
      {
        query: UPDATE_ACCOUNT,
        variables: updatedAccount,
      },
      {
        // Inject mocked data sources or auth context
        contextValue: { dataSources: { accounts } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        updateAccount: {
          _id: updatedAccount.accountId,
          balance: updatedAccount.balance,
          name: updatedAccount.name,
          transactions: updatedAccount.transactions,
        },
      });
    }
  });

  it('deletes an account', async () => {
    const response = await server.executeOperation(
      {
        query: DELETE_ACCOUNT,
        variables: { accountId: mockAccounts[0]._id.toString() },
      },
      {
        // Inject mocked data sources or auth context
        contextValue: { dataSources: { accounts } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        deleteAccount: {
          _id: mockAccounts[0]._id.toString(),
        },
      });
    }
  });
});
