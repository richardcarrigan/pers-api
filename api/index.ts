import 'dotenv/config';

import { ApolloServer, HeaderMap } from '@apollo/server';
import type { HTTPGraphQLResponse } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { MongoClient } from 'mongodb';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import Accounts from './datasources/accounts.js';
import UserSettings from './datasources/userSettings.js';
import resolvers from './resolvers.js';
import typeDefs from './schema.js';

export interface GraphQLContext extends Record<string, unknown> {
  dataSources?: {
    accounts?: Accounts;
    userSettings?: UserSettings;
  }
}

const server = new ApolloServer<GraphQLContext>({ typeDefs, resolvers });
let serverStartPromise: Promise<void> | undefined;
let clientPromise: Promise<MongoClient> | undefined;

async function startServer(): Promise<void> {
  if (!serverStartPromise) {
    serverStartPromise = server.start().catch((error) => {
      serverStartPromise = undefined;
      throw error;
    });
  }

  await serverStartPromise;
}

async function getMongoClient(): Promise<MongoClient> {
  if (!process.env.DB_CONNECTION_STRING) {
    throw new Error('DB_CONNECTION_STRING is required');
  }

  if (!clientPromise) {
    const client = new MongoClient(process.env.DB_CONNECTION_STRING);
    clientPromise = client.connect().catch((error) => {
      clientPromise = undefined;
      throw error;
    });
  }

  return clientPromise;
}

async function createContext(): Promise<GraphQLContext> {
  const client = await getMongoClient();
  return {
    dataSources: {
      accounts: new Accounts({
        modelOrCollection: client.db().collection('accounts'),
      }),
      userSettings: new UserSettings({
        modelOrCollection: client.db().collection('userSettings'),
      }),
    },
  };
}

function parseGetBody(
  searchParams: URLSearchParams,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  for (const name of ['query', 'operationName']) {
    const value = searchParams.get(name);
    if (value !== null) body[name] = value;
  }

  for (const name of ['variables', 'extensions']) {
    const value = searchParams.get(name);
    if (value !== null) body[name] = JSON.parse(value);
  }

  return body;
}

function responseHeaders(
  apolloHeaders: Iterable<[string, string]>,
): Headers {
  const headers = new Headers();
  for (const [name, value] of apolloHeaders) {
    headers.set(name, value);
  }

  headers.set('access-control-allow-origin', '*');
  headers.set('access-control-allow-methods', 'GET, POST, OPTIONS');
  headers.set('access-control-allow-headers', 'content-type, authorization');
  return headers;
}

function createResponse(result: HTTPGraphQLResponse): Response {
  const headers = responseHeaders(result.headers);
  const status = result.status ?? 200;

  if (result.body.kind === 'complete') {
    return new Response(result.body.string, { status, headers });
  }

  const encoder = new TextEncoder();
  const iterator = result.body.asyncIterator;
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await iterator.next();
        if (done) {
          controller.close();
        } else {
          controller.enqueue(encoder.encode(value));
        }
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await iterator.return?.();
    },
  });

  return new Response(stream, { status, headers });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const headers = new Headers({
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type, authorization',
    });

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== 'GET' && request.method !== 'POST') {
      headers.set('allow', 'GET, POST, OPTIONS');
      return new Response('Method not allowed', { status: 405, headers });
    }

    let body;
    try {
      const url = new URL(request.url);
      body =
        request.method === 'GET'
          ? parseGetBody(url.searchParams)
          : await request.json();
    } catch {
      return new Response('Invalid GraphQL request body', {
        status: 400,
        headers,
      });
    }

    await startServer();
    const apolloHeaders = new HeaderMap();
    for (const [name, value] of request.headers) {
      apolloHeaders.set(name, value);
    }

    const result = await server.executeHTTPGraphQLRequest({
      httpGraphQLRequest: {
        method: request.method,
        headers: apolloHeaders,
        search: new URL(request.url).search,
        body,
        signal: request.signal,
      },
      context: createContext,
    });

    return createResponse(result);
  },
};

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : undefined;

if (process.env.VERCEL !== '1' && invokedPath === import.meta.url) {
  const port = Number.parseInt(process.env.PORT ?? '4000', 10);
  const { url } = await startStandaloneServer(server, {
    context: createContext,
    listen: { port },
  });
  console.log(`Server is running at ${url}`);
}
