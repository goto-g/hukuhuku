import { defineFunction, secret } from '@aws-amplify/backend';

export const generateEmbedding = defineFunction({
  name: 'generate-embedding',
  timeoutSeconds: 30,
  environment: {
    VOYAGE_API_KEY: secret('VOYAGE_API_KEY'),
  },
});
