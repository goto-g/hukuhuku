import { defineFunction } from '@aws-amplify/backend';

export const getUploadUrl = defineFunction({
  name: 'get-upload-url',
  // data/resource.ts でリゾルバとして参照されるため data スタックに配置する（循環参照防止）
  resourceGroupName: 'data',
  timeoutSeconds: 10,
  environment: {
    // STORAGE_BUCKET_NAME は backend.ts で addEnvironment する
  },
});
