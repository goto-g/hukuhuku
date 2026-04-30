import { defineFunction } from '@aws-amplify/backend';

export const autoIndexEmbedding = defineFunction({
  name: 'auto-index-embedding',
  resourceGroupName: 'data',
  timeoutSeconds: 60,
  environment: {
    VOYAGE_API_KEY: process.env.VOYAGE_API_KEY ?? '',
    // VECTOR_BUCKET_NAME・VECTOR_INDEX_NAME・STORAGE_BUCKET_NAME は backend.ts で addEnvironment する
  },
});
