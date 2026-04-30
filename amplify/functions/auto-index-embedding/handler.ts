import type { DynamoDBStreamHandler } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { fetchVoyageEmbedding } from '../shared/voyageHelper';
import { putVectors } from '../shared/s3VectorsHttp';

const VOYAGE_SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

const s3 = new S3Client({});

async function imagePathToBase64DataUri(imagePath: string): Promise<string> {
  const res = await s3.send(new GetObjectCommand({
    Bucket: process.env.STORAGE_BUCKET_NAME!,
    Key: imagePath,
  }));

  // "image/png; charset=utf-8" → "image/png" に正規化
  const rawContentType = res.ContentType ?? 'image/jpeg';
  const mimeType = rawContentType.split(';')[0].trim().toLowerCase();
  const buf = Buffer.from(await res.Body!.transformToByteArray());

  console.log(`[toBase64DataUri] mimeType="${mimeType}" bytes=${buf.length}`);

  if (!VOYAGE_SUPPORTED_TYPES.has(mimeType)) {
    console.log(`[toBase64DataUri] converting ${mimeType} → image/jpeg via sharp`);
    const converted = await sharp(buf).jpeg().toBuffer();
    return `data:image/jpeg;base64,${converted.toString('base64')}`;
  }

  return `data:${mimeType};base64,${buf.toString('base64')}`;
}

export const handler: DynamoDBStreamHandler = async (event) => {
  for (const record of event.Records) {
    if (record.eventName !== 'INSERT') continue;
    if (!record.dynamodb?.NewImage) continue;

    const item = unmarshall(
      record.dynamodb.NewImage as Record<string, AttributeValue>,
    ) as { id: string; name: string; description: string; size?: string; imagePath?: string };

    const { id, name, description, size, imagePath } = item;
    const text = `${name} ${description} サイズ:${size ?? 'M'}`;

    console.log(`[auto-index] start itemId=${id} hasImage=${!!imagePath}`);

    // 1. 画像付きで埋め込みを試みる
    if (imagePath) {
      try {
        const resolvedImageUrl = await imagePathToBase64DataUri(imagePath);
        const vector = await fetchVoyageEmbedding(text, 'document', resolvedImageUrl);
        await putVectors(
          process.env.VECTOR_BUCKET_NAME!,
          process.env.VECTOR_INDEX_NAME!,
          [{ key: id, data: { float32: vector } }],
        );
        console.log(`[auto-index] OK (text+image) itemId=${id}`);
        continue;
      } catch (imgErr) {
        const msg = imgErr instanceof Error ? imgErr.message : String(imgErr);
        console.warn(`[auto-index] image path failed, retrying text-only. reason="${msg}"`);
      }
    }

    // 2. テキストのみでフォールバック
    try {
      const vector = await fetchVoyageEmbedding(text, 'document');
      await putVectors(
        process.env.VECTOR_BUCKET_NAME!,
        process.env.VECTOR_INDEX_NAME!,
        [{ key: id, data: { float32: vector } }],
      );
      console.log(`[auto-index] OK (text-only) itemId=${id}`);
    } catch (err) {
      console.error(`[auto-index] failed itemId=${id}:`, err);
    }
  }
};
