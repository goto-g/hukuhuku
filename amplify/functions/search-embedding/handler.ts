import type { Schema } from '../../data/resource';
import { fetchVoyageEmbedding } from '../shared/voyageHelper';
import { queryVectors } from '../shared/s3VectorsHttp';

type SearchHit = { id: string; score: number };

export const handler: Schema['searchByEmbedding']['functionHandler'] = async (event) => {
  const { query, topK } = event.arguments;

  let queryVector: number[];
  try {
    queryVector = await fetchVoyageEmbedding(query, 'query');
  } catch (err) {
    const msg = err instanceof Error ? `${err.message}${err.cause ? ` (cause: ${String(err.cause)})` : ''}` : String(err);
    throw new Error(`[Voyage AI] ${msg}`);
  }

  let result: Awaited<ReturnType<typeof queryVectors>>;
  try {
    result = await queryVectors(
      process.env.VECTOR_BUCKET_NAME!,
      process.env.VECTOR_INDEX_NAME!,
      queryVector,
      topK ?? 20,
    );
  } catch (err) {
    const msg = err instanceof Error ? `${err.message}${err.cause ? ` (cause: ${String(err.cause)})` : ''}` : String(err);
    throw new Error(`[S3 Vectors] ${msg}`);
  }

  const hits: SearchHit[] = (result.vectors ?? []).map((v) => ({
    id: v.key,
    score: v.distance != null ? 1 - v.distance : 0,
  }));

  return JSON.stringify(hits);
};
