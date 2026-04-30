import { defineFunction } from '@aws-amplify/backend';

export const indexEmbedding = defineFunction({
  name: 'index-embedding',
  resourceGroupName: 'data',
  timeoutSeconds: 30,
  environment: {
    VOYAGE_API_KEY: process.env.VOYAGE_API_KEY ?? '',
    // VECTOR_BUCKET_NAME・VECTOR_INDEX_NAME・STORAGE_BUCKET_NAME・DONATION_ITEM_TABLE_NAME は backend.ts で addEnvironment する
  },
});
