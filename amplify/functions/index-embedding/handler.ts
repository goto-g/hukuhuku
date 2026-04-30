import type { Schema } from '../../data/resource';
import { fetchVoyageEmbedding } from '../shared/voyageHelper';
import { putVectors } from '../shared/s3VectorsHttp';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient, DeleteItemCommand } from '@aws-sdk/client-dynamodb';

const s3 = new S3Client({});
const dynamo = new DynamoDBClient({});

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB（フロントエンドと統一）

// Voyage AI (voyage-multimodal-3) がサポートする画像形式と magic bytes
// Content-Type ヘッダーはクライアントが偽装できるため、ファイル先頭バイトで判定する
const IMAGE_SIGNATURES: Array<{ mimeType: string; magic: number[]; extraCheck?: (buf: Buffer) => boolean }> = [
  { mimeType: 'image/jpeg', magic: [0xFF, 0xD8, 0xFF] },
  { mimeType: 'image/png',  magic: [0x89, 0x50, 0x4E, 0x47] },
  { mimeType: 'image/gif',  magic: [0x47, 0x49, 0x46, 0x38] },
  {
    mimeType: 'image/webp',
    magic: [0x52, 0x49, 0x46, 0x46], // "RIFF"
    // offset 8–11 が "WEBP" であることも確認
    extraCheck: (buf) => buf.slice(8, 12).toString('ascii') === 'WEBP',
  },
];

/** magic bytes でファイル形式を判定する。非対応形式は null を返す。 */
function detectMimeType(buf: Buffer): string | null {
  for (const sig of IMAGE_SIGNATURES) {
    const magicMatches = sig.magic.every((byte, i) => buf[i] === byte);
    if (!magicMatches) continue;
    if (sig.extraCheck && !sig.extraCheck(buf)) continue;
    return sig.mimeType;
  }
  return null;
}

/** ファイルサイズ・magic bytes によるバリデーション失敗を表す専用エラー */
class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * S3 プリサインド URL から base64 データ URI に変換する。
 * - ファイルサイズ超過・非対応形式の場合は ValidationError を投げる
 */
async function toBase64DataUri(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`画像の取得に失敗しました (HTTP ${res.status}): ${await res.text()}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());

  if (buf.length > MAX_FILE_SIZE_BYTES) {
    throw new ValidationError(`ファイルサイズが上限 (${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB) を超えています`);
  }

  const mimeType = detectMimeType(buf);
  if (!mimeType) {
    throw new ValidationError('対応していない画像形式です。JPEG, PNG, WebP, GIF のみ使用できます');
  }

  return `data:${mimeType};base64,${buf.toString('base64')}`;
}

/** バリデーション失敗時に S3 ファイルと DynamoDB レコードを削除する */
async function cleanupOnValidationFailure(itemId: string, imagePath: string): Promise<void> {
  const results = await Promise.allSettled([
    s3.send(new DeleteObjectCommand({
      Bucket: process.env.STORAGE_BUCKET_NAME!,
      Key: imagePath,
    })),
    dynamo.send(new DeleteItemCommand({
      TableName: process.env.DONATION_ITEM_TABLE_NAME!,
      Key: { id: { S: itemId } },
    })),
  ]);

  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      const target = i === 0 ? 'S3' : 'DynamoDB';
      console.error(`[index-embedding] cleanup failed (${target}) itemId=${itemId}:`, result.reason);
    }
  });
}

export const handler: Schema['indexEmbedding']['functionHandler'] = async (event) => {
  const { itemId, imagePath, text, imageUrl } = event.arguments;
  console.log(`[index-embedding] start itemId=${itemId} hasImage=${!!imageUrl}`);

  // 1. 画像付きで埋め込みを試みる
  if (imageUrl) {
    let dataUri: string;
    try {
      dataUri = await toBase64DataUri(imageUrl);
    } catch (err) {
      if (err instanceof ValidationError) {
        // バリデーション失敗: S3 と DynamoDB を削除して処理を中断
        console.warn(`[index-embedding] validation failed itemId=${itemId} reason="${err.message}"`);
        await cleanupOnValidationFailure(itemId, imagePath);
        return false;
      }
      // ネットワークエラー等: テキストのみにフォールバック
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[index-embedding] image fetch failed, retrying text-only. reason="${msg}"`);
      dataUri = '';
    }

    if (dataUri) {
      try {
        const vector = await fetchVoyageEmbedding(text, 'document', dataUri);
        await putVectors(
          process.env.VECTOR_BUCKET_NAME!,
          process.env.VECTOR_INDEX_NAME!,
          [{ key: itemId, data: { float32: vector } }],
        );
        console.log(`[index-embedding] OK (text+image) itemId=${itemId}`);
        return true;
      } catch (embeddingErr) {
        const msg = embeddingErr instanceof Error ? embeddingErr.message : String(embeddingErr);
        console.warn(`[index-embedding] embedding failed, retrying text-only. reason="${msg}"`);
      }
    }
  }

  // 2. テキストのみで埋め込み（画像取得失敗・埋め込み失敗時のフォールバック、または画像なし）
  const vector = await fetchVoyageEmbedding(text, 'document');
  await putVectors(
    process.env.VECTOR_BUCKET_NAME!,
    process.env.VECTOR_INDEX_NAME!,
    [{ key: itemId, data: { float32: vector } }],
  );
  console.log(`[index-embedding] OK (text-only) itemId=${itemId}`);
  return true;
};
