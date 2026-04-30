import { defineFunction } from '@aws-amplify/backend';

export const searchEmbedding = defineFunction({
  name: 'search-embedding',
  timeoutSeconds: 30,
  environment: {
    VOYAGE_API_KEY: process.env.VOYAGE_API_KEY ?? '',
    // VECTOR_BUCKET_NAME・VECTOR_INDEX_NAME は backend.ts で addEnvironment する
  },
});
