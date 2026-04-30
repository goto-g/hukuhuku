import {
  S3VectorsClient,
  PutVectorsCommand,
  QueryVectorsCommand,
} from '@aws-sdk/client-s3vectors';

const client = new S3VectorsClient({});

export const putVectors = async (
  vectorBucketName: string,
  indexName: string,
  vectors: Array<{ key: string; data: { float32: number[] } }>,
): Promise<void> => {
  await client.send(new PutVectorsCommand({
    vectorBucketName,
    indexName,
    vectors: vectors.map((v) => ({
      key: v.key,
      data: { float32: v.data.float32 },
    })),
  }));
};

export const queryVectors = async (
  vectorBucketName: string,
  indexName: string,
  queryVector: number[],
  topK: number,
): Promise<{ vectors?: Array<{ key: string; distance?: number }> }> => {
  const result = await client.send(new QueryVectorsCommand({
    vectorBucketName,
    indexName,
    topK,
    queryVector: { float32: queryVector },
    returnDistance: true,
  }));

  return {
    vectors: result.vectors?.map((v) => ({
      key: v.key!,
      distance: v.distance,
    })),
  };
};
