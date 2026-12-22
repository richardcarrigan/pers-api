import { ApolloServer } from '@apollo/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import resolvers from '../../../api/resolvers';
import typeDefs from '../../../api/schema';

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
  let mockAccounts;
  let mockDb;
  let server;

  beforeEach(() => {
    mockAccounts = [
      {
        _id: '1',
        balance: 1000,
        name: 'Checking Account',
        userId: '1',
        transactions: [],
      },
      {
        _id: '2',
        balance: 5000,
        name: 'Savings Account',
        userId: '1',
        transactions: [],
      },
    ];
    mockDb = {
      addAccount: vi.fn().mockResolvedValue(mockAccounts[0]),
      deleteAccount: vi.fn().mockResolvedValue({ _id: mockAccounts[0]._id }),
      getAccount: vi.fn().mockResolvedValue(mockAccounts[0]),
      getAccounts: vi.fn().mockResolvedValue(mockAccounts),
      updateAccount: vi.fn().mockResolvedValue(mockAccounts[0]),
    };

    server = new ApolloServer({ typeDefs, resolvers });
  });

  it('fetches accounts for a user', async () => {
    const response = await server.executeOperation(
      {
        query: GET_ACCOUNTS,
        variables: { userId: '1' },
      },
      {
        // Inject mocked data sources or auth context
        contextValue: { dataSources: { accounts: mockDb } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        accounts: mockAccounts.map(({ _id, balance, name }) => ({
          _id,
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
        variables: { id: '1', userId: '1' },
      },
      {
        // Inject mocked data sources or auth context
        contextValue: { dataSources: { accounts: mockDb } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        account: {
          _id: mockAccounts[0]._id,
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
        contextValue: { dataSources: { accounts: mockDb } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        addAccount: {
          _id: mockAccounts[0]._id,
          balance: mockAccounts[0].balance,
          name: mockAccounts[0].name,
          transactions: mockAccounts[0].transactions,
        },
      });
    }
  });

  it('updates an account', async () => {
    const updatedAccount = {
      accountId: mockAccounts[0]._id,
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
        contextValue: { dataSources: { accounts: mockDb } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        updateAccount: {
          _id: mockAccounts[0]._id,
          balance: mockAccounts[0].balance,
          name: mockAccounts[0].name,
          transactions: mockAccounts[0].transactions,
        },
      });
    }
  });

  it('deletes an account', async () => {
    const response = await server.executeOperation(
      {
        query: DELETE_ACCOUNT,
        variables: { accountId: mockAccounts[0]._id },
      },
      {
        // Inject mocked data sources or auth context
        contextValue: { dataSources: { accounts: mockDb } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data).toEqual({
        deleteAccount: {
          _id: mockAccounts[0]._id,
        },
      });
    }
  });
});
