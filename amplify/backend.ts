import { defineBackend } from '@aws-amplify/backend';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { aws_iam as iam, aws_lambda as lambda } from 'aws-cdk-lib';
import {
  CfnVectorBucket,
  CfnIndex,
} from 'aws-cdk-lib/aws-s3vectors';

import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { indexEmbedding } from './functions/index-embedding/resource';
import { searchEmbedding } from './functions/search-embedding/resource';
import { getUploadUrl } from './functions/get-upload-url/resource';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const backend = defineBackend({
  auth,
  data,
  storage,
  indexEmbedding,
  searchEmbedding,
  getUploadUrl,
});

// ── S3 Vectors リソース定義 ──────────────────────────────────────────────────
const vectorStack = backend.createStack('VectorStack');

const BUCKET_NAME = 'donation-vectors';
const INDEX_NAME  = 'donation-items';

const vectorBucket = new CfnVectorBucket(vectorStack, 'VectorBucket', {
  vectorBucketName: BUCKET_NAME,
});

const vectorIndex = new CfnIndex(vectorStack, 'VectorIndex', {
  vectorBucketArn: vectorBucket.attrVectorBucketArn,
  indexName: INDEX_NAME,
  dataType: 'float32',
  dimension: 1024,             // voyage-multimodal-3 の出力次元
  distanceMetric: 'cosine',
});
vectorIndex.addDependency(vectorBucket);

// ── index-embedding Lambda への環境変数 + IAM ────────────────────────────────
const indexLambda = backend.indexEmbedding.resources.lambda as lambda.Function;

// sharp (ネイティブバイナリ) を Lambda Layer として追加
const sharpLayer = new lambda.LayerVersion(vectorStack, 'SharpLayer', {
  code: lambda.Code.fromAsset(
    path.join(__dirname, 'layers/sharp'),
  ),
  compatibleRuntimes: [lambda.Runtime.NODEJS_22_X],
  description: 'sharp image processing library for linux-x64',
});
indexLambda.addLayers(sharpLayer);

indexLambda.addEnvironment('VECTOR_BUCKET_NAME', BUCKET_NAME);
indexLambda.addEnvironment('VECTOR_INDEX_NAME', INDEX_NAME);

// ── index-embedding Lambda へのストレージ削除 + DynamoDB 削除権限 ─────────────
const storageBucket = backend.storage.resources.bucket;
indexLambda.addEnvironment('STORAGE_BUCKET_NAME', storageBucket.bucketName);
indexLambda.addToRolePolicy(
  new iam.PolicyStatement({
    actions: ['s3:DeleteObject'],
    resources: [`${storageBucket.bucketArn}/public/donation-items/*`],
  }),
);

const donationItemTable = backend.data.resources.tables['DonationItem'];
indexLambda.addEnvironment('DONATION_ITEM_TABLE_NAME', donationItemTable.tableName);
indexLambda.addToRolePolicy(
  new iam.PolicyStatement({
    actions: ['dynamodb:DeleteItem'],
    resources: [donationItemTable.tableArn],
  }),
);

indexLambda.addToRolePolicy(
  new iam.PolicyStatement({
    actions: ['s3vectors:PutVectors'],
    resources: [
      vectorBucket.attrVectorBucketArn,
      vectorIndex.attrIndexArn,
    ],
  }),
);

// ── search-embedding Lambda への環境変数 + IAM ───────────────────────────────
const searchLambda = backend.searchEmbedding.resources.lambda as lambda.Function;

searchLambda.addEnvironment('VECTOR_BUCKET_NAME', BUCKET_NAME);
searchLambda.addEnvironment('VECTOR_INDEX_NAME', INDEX_NAME);

searchLambda.addToRolePolicy(
  new iam.PolicyStatement({
    actions: ['s3vectors:QueryVectors'],
    resources: [
      vectorBucket.attrVectorBucketArn,
      vectorIndex.attrIndexArn,
    ],
  }),
);

// ── get-upload-url Lambda への環境変数 + IAM ──────────────────────────────────
const getUploadUrlLambda = backend.getUploadUrl.resources.lambda as lambda.Function;

// presigned POST URL の署名に s3:PutObject 権限が必要
getUploadUrlLambda.addEnvironment('STORAGE_BUCKET_NAME', storageBucket.bucketName);
getUploadUrlLambda.addToRolePolicy(
  new iam.PolicyStatement({
    actions: ['s3:PutObject'],
    resources: [`${storageBucket.bucketArn}/public/donation-items/*`],
  }),
);
