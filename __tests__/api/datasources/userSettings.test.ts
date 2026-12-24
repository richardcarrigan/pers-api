import { ApolloServer } from '@apollo/server';
import { MongoClient } from 'mongodb';
import type { Collection, Document } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import UserSettings from '../../../api/datasources/userSettings.js';
import resolvers from '../../../api/resolvers.js';
import typeDefs from '../../../api/schema.js';
import type { TransactionSortOrder } from '../../../api/types.js';
import type { GraphQLContext } from '../../../api/index.js';

interface TestUserSettings extends Document {
  _id: string;
  transactionSortOrder: TransactionSortOrder;
}

const GET_USER_SETTINGS = `#graphql
  query GetUserSettings($userId: String!) {
    userSettings(userId: $userId) {
      userId
      transactionSortOrder
    }
  }
`;

const UPDATE_USER_SETTINGS = `#graphql
  mutation UpdateUserSettings(
    $userId: String!
    $transactionSortOrder: TransactionSortOrder!
  ) {
    updateUserSettings(
      userId: $userId
      transactionSortOrder: $transactionSortOrder
    ) {
      userId
      transactionSortOrder
    }
  }
`;

describe('User settings', () => {
  let client: MongoClient;
  let collection: Collection<TestUserSettings>;
  let mongo: MongoMemoryServer;
  let server: ApolloServer<GraphQLContext>;
  let userSettings: UserSettings;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    client = new MongoClient(mongo.getUri());
    await client.connect();
    collection =
      client.db('test').collection<TestUserSettings>('userSettings');
    server = new ApolloServer({ typeDefs, resolvers });
  });

  beforeEach(async () => {
    await collection.deleteMany({});
    userSettings = new UserSettings({ modelOrCollection: collection });
  });

  afterAll(async () => {
    await server.stop();
    await client.close();
    await mongo.stop();
  });

  it('defaults each user to oldest-to-newest', async () => {
    const response = await server.executeOperation(
      {
        query: GET_USER_SETTINGS,
        variables: { userId: 'user-1' },
      },
      {
        contextValue: { dataSources: { userSettings } },
      },
    );

    expect(response.body.kind).toBe('single');
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data.userSettings).toEqual({
        userId: 'user-1',
        transactionSortOrder: 'OLDEST_TO_NEWEST',
      });
    }
  });

  it('persists sort order independently for each user', async () => {
    const updateResponse = await server.executeOperation(
      {
        query: UPDATE_USER_SETTINGS,
        variables: {
          userId: 'user-1',
          transactionSortOrder: 'NEWEST_TO_OLDEST',
        },
      },
      {
        contextValue: { dataSources: { userSettings } },
      },
    );

    expect(updateResponse.body.kind).toBe('single');
    if (updateResponse.body.kind === 'single') {
      expect(updateResponse.body.singleResult.errors).toBeUndefined();
      expect(
        updateResponse.body.singleResult.data.updateUserSettings,
      ).toEqual({
        userId: 'user-1',
        transactionSortOrder: 'NEWEST_TO_OLDEST',
      });
    }

    const firstUserResponse = await server.executeOperation(
      {
        query: GET_USER_SETTINGS,
        variables: { userId: 'user-1' },
      },
      {
        contextValue: { dataSources: { userSettings } },
      },
    );
    const secondUserResponse = await server.executeOperation(
      {
        query: GET_USER_SETTINGS,
        variables: { userId: 'user-2' },
      },
      {
        contextValue: { dataSources: { userSettings } },
      },
    );

    expect(firstUserResponse.body.kind).toBe('single');
    expect(secondUserResponse.body.kind).toBe('single');
    if (
      firstUserResponse.body.kind === 'single' &&
      secondUserResponse.body.kind === 'single'
    ) {
      expect(
        firstUserResponse.body.singleResult.data.userSettings
          .transactionSortOrder,
      ).toBe('NEWEST_TO_OLDEST');
      expect(
        secondUserResponse.body.singleResult.data.userSettings
          .transactionSortOrder,
      ).toBe('OLDEST_TO_NEWEST');
    }
  });
});
