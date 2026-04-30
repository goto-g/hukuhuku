import { fetchAuthSession } from 'aws-amplify/auth';
import outputs from '../../amplify_outputs.json';
import { dataClient } from './dataClient';

type ProviderReview = {
  id: string;
  providerName: string;
  comment: string;
  createdAt: string;
};

export const hasProviderReviewModel = Boolean(
  (outputs as {
    data?: { model_introspection?: { models?: Record<string, unknown> } };
  }).data?.model_introspection?.models?.ProviderReview,
);

const resolveAuthModes = async (): Promise<Array<'userPool' | 'iam'>> => {
  const session = await fetchAuthSession();
  return session.tokens?.idToken ? ['userPool', 'iam'] : ['iam', 'userPool'];
};

const getReviewErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message) {
    if (
      error.message.includes('Cannot query field')
      || error.message.includes('Cannot return null for non-nullable type')
    ) {
      return 'ProviderReview モデルがバックエンドに反映されていません。Amplifyを再デプロイしてamplify_outputs.jsonを更新してください。';
    }
    return error.message;
  }

  return fallback;
};

export const listProviderReviews = async (providerName: string): Promise<ProviderReview[]> => {
  const authModes = await resolveAuthModes();
  let lastError: unknown;

  for (const authMode of authModes) {
    try {
      const result = await dataClient.models.ProviderReview.list({ authMode });
      if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].message);
      }

      return result.data
        .filter((review) => review.providerName === providerName)
        .map((review) => ({
          id: review.id,
          providerName: review.providerName,
          comment: review.comment,
          createdAt: review.createdAt || '',
        }))
        .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(getReviewErrorMessage(lastError, '口コミ一覧の取得に失敗しました。'));
};

export const addProviderReview = async (providerName: string, comment: string): Promise<void> => {
  const authModes = await resolveAuthModes();
  let lastError: unknown;

  for (const authMode of authModes) {
    try {
      // Amplify Gen2 の型定義がスキーマと一致しないため cast する
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await dataClient.models.ProviderReview.create(
        { providerName, comment } as any,
        { authMode },
      );

      if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].message);
      }

      return;
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(getReviewErrorMessage(lastError, '口コミの保存に失敗しました。'));
};

export const getProviderReviewModelError = () => 'ProviderReview モデルがバックエンドに反映されていません。Amplifyを再デプロイしてamplify_outputs.jsonを更新してください。';

export type { ProviderReview };
