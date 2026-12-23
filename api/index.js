require('dotenv').config();

import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { MongoClient } from 'mongodb';

import Accounts from './datasources/accounts';
import resolvers from './resolvers';
import typeDefs from './schema';

async function startApolloServer(typeDefs, resolvers) {
  const client = new MongoClient(process.env.DB_CONNECTION_STRING);
  await client.connect();

  const server = new ApolloServer({
    typeDefs,
    resolvers,
  });

  const { url } = await startStandaloneServer(server, {
    context: async ({ req }) => ({
      dataSources: {
        accounts: new Accounts({
          modelOrCollection: client.db().collection('accounts'),
        }),
      },
    }),
    listen: { port: process.env.PORT },
  });

  console.log(`
    🚀  Server is running
    🔉  Listening on port ${process.env.PORT}
    📭  Query at ${url}
  `);
}

startApolloServer(typeDefs, resolvers);
