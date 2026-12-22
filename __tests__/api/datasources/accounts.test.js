import { ApolloServer } from '@apollo/server';
import { describe, expect, it, vi } from 'vitest';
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

describe('Account Queries', () => {
  it('fetches accounts for a user', async () => {
    const mockAccounts = [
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
    const mockDb = {
      getAccounts: vi.fn().mockResolvedValue(mockAccounts),
    };

    const server = new ApolloServer({ typeDefs, resolvers });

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
});
