import type { Schema } from '../../data/resource';
import { S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';

const s3 = new S3Client({});

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB（フロントエンド・index-embedding と統一）
const EXPIRES_SECONDS = 300; // プリサインド URL の有効期限: 5分

const sanitizeFileName = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, '_');

export const handler: Schema['getUploadUrl']['functionHandler'] = async (event) => {
  const { fileName, contentType } = event.arguments;

  if (!ALLOWED_TYPES.has(contentType)) {
    throw new Error(`非対応の画像形式です: ${contentType}`);
  }

  const key = `public/donation-items/${Date.now()}-${sanitizeFileName(fileName)}`;

  const { url, fields } = await createPresignedPost(s3, {
    Bucket: process.env.STORAGE_BUCKET_NAME!,
    Key: key,
    Conditions: [
      // S3 がアップロード時にサイズと Content-Type を強制検証する
      ['content-length-range', 0, MAX_SIZE_BYTES],
      ['eq', '$Content-Type', contentType],
    ],
    Fields: {
      'Content-Type': contentType,
    },
    Expires: EXPIRES_SECONDS,
  });

  return JSON.stringify({ url, fields, key });
};
