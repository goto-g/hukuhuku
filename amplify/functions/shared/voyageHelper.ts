const ENDPOINT = 'https://api.voyageai.com/v1/multimodalembeddings';
const MODEL = 'voyage-multimodal-3';

type ContentItem =
  | { type: 'text'; text: string }
  | { type: 'image_base64'; image_base64: string };

export const fetchVoyageEmbedding = async (
  text: string,
  inputType: 'document' | 'query',
  imageUrl?: string,
): Promise<number[]> => {
  const apiKey = process.env.VOYAGE_API_KEY;
  if (!apiKey) throw new Error('VOYAGE_API_KEY が設定されていません。');

  const content: ContentItem[] = [{ type: 'text', text }];
  if (imageUrl) content.push({ type: 'image_base64', image_base64: imageUrl });

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        inputs: [{ content }],
        model: MODEL,
        input_type: inputType,
      }),
    });
  } catch (err) {
    const cause = err instanceof Error ? `${err.message}${err.cause ? ` / ${String(err.cause)}` : ''}` : String(err);
    throw new Error(`Voyage AI への接続に失敗しました: ${cause}`);
  }

  const rawText = await response.text();
  if (!response.ok) {
    throw new Error(`Voyage AI APIエラー (${response.status}): ${rawText}`);
  }

  const parsed = JSON.parse(rawText) as {
    data: Array<{ embedding: number[]; index: number }>;
  };
  const vec = parsed.data[0]?.embedding;
  if (!vec) throw new Error('Voyage AI: embedding を取得できませんでした。');

  return vec;
};
