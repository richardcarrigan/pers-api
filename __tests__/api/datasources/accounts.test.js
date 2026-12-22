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
      getAccount: vi.fn().mockResolvedValue(mockAccounts[0]),
      getAccounts: vi.fn().mockResolvedValue(mockAccounts),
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
});
