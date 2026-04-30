import React, { useEffect, useState } from 'react';
import { generateClient } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import outputs from '../../amplify_outputs.json';
import Header from '../components/Header';
import ImageCarousel from '../components/ImageCarousel';
import { useNavigate, useParams } from 'react-router-dom';
import { dataClient } from '../lib/dataClient';
import styles from './css/DonationRequestScreen.module.css';

const apiClient = generateClient();

const createDonationRequestMutation = /* GraphQL */ `
  mutation CreateDonationRequest($input: CreateDonationRequestInput!) {
    createDonationRequest(input: $input) {
      id
    }
  }
`;

type DonationItemSummary = {
  id: string;
  name: string;
  providerName: string;
  imageUrl: string;
};

const hasDonationRequestModel = Boolean(
  (outputs as {
    data?: { model_introspection?: { models?: Record<string, unknown> } };
  }).data?.model_introspection?.models?.DonationRequest,
);

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    if (
      error.message.includes('Cannot query field "createDonationRequest"')
      || error.message.includes('Unknown type "CreateDonationRequestInput"')
    ) {
      return 'DonationRequest モデルがバックエンドに反映されていません。Amplifyを再デプロイしてamplify_outputs.jsonを更新してください。';
    }

    return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    const maybeError = error as {
      errors?: Array<{ message?: string }>;
      message?: string;
    };

    if (Array.isArray(maybeError.errors) && maybeError.errors[0]?.message) {
      const message = maybeError.errors[0].message;
      if (
        message.includes('Cannot query field "createDonationRequest"')
        || message.includes('Unknown type "CreateDonationRequestInput"')
      ) {
        return 'DonationRequest モデルがバックエンドに反映されていません。Amplifyを再デプロイしてamplify_outputs.jsonを更新してください。';
      }
      return message;
    }

    if (maybeError.message) {
      return maybeError.message;
    }
  }

  return '提供依頼の処理に失敗しました。';
};

const resolveAuthModes = async (): Promise<Array<'userPool' | 'iam'>> => {
  const session = await fetchAuthSession();
  return session.tokens?.idToken ? ['userPool', 'iam'] : ['iam', 'userPool'];
};

const fetchDonationItem = async (itemId: string) => {
  const authModes = await resolveAuthModes();
  let lastError: unknown;

  for (const authMode of authModes) {
    try {
      const result = await dataClient.models.DonationItem.get({ id: itemId }, { authMode });
      if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].message);
      }
      if (!result.data) {
        throw new Error('対象の品物が見つかりません。');
      }
      return result.data;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
};

const createDonationRequest = async (itemId: string, message: string) => {
  const authModes = await resolveAuthModes();
  let lastError: unknown;

  for (const authMode of authModes) {
    try {
      const result = await apiClient.graphql({
        query: createDonationRequestMutation,
        authMode,
        variables: {
          input: {
            itemId,
            message,
          },
        },
      });

      if ('errors' in result && result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].message);
      }

      return;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
};

const DonationRequestScreen: React.FC = () => {
  const navigate = useNavigate();
  const { itemId } = useParams<{ itemId: string }>();
  const [item, setItem] = useState<DonationItemSummary | null>(null);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const loadItem = async () => {
      if (!hasDonationRequestModel) {
        setItem(null);
        setErrorMessage('DonationRequest モデルがバックエンドに反映されていません。');
        setIsLoading(false);
        return;
      }

      if (!itemId) {
        setItem(null);
        setErrorMessage('対象の品物が選択されていません。');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage('');

      try {
        const data = await fetchDonationItem(itemId);
        let imageUrl = '';
        try {
          const { url } = await getUrl({ path: data.imagePath });
          imageUrl = url.toString();
        } catch {
          imageUrl = '';
        }

        setItem({
          id: data.id,
          name: data.name,
          providerName: data.providerName || '提供団体',
          imageUrl,
        });
      } catch (error) {
        setItem(null);
        setErrorMessage(getErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    };

    void loadItem();
  }, [itemId]);

  const handleSubmit = async () => {
    if (!hasDonationRequestModel) {
      setErrorMessage('DonationRequest モデルがバックエンドに反映されていません。Amplify反映後に再実行してください。');
      return;
    }

    if (!itemId) {
      setErrorMessage('対象の品物が選択されていません。');
      return;
    }

    if (!message.trim()) {
      setErrorMessage('メッセージを入力してください。');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await createDonationRequest(itemId, message.trim());
      setMessage('');
      navigate(`/items/${itemId}/request/complete`);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.screen}>
      <Header />

      {/* メインコンテンツ背景 */}
      <div className={styles.contentBg} />

      {/* スクロール可能コンテンツ */}
      <div className={styles.scrollArea}>
        {/* ご提供品画像（大） */}
        <div className={styles.mainImage}>
          {item?.imageUrl
            ? <img src={item.imageUrl} alt={item.name} className={styles.mainImageContent} />
            : <span className={styles.imageFallbackText}>{isLoading ? '読み込み中...' : '画像なし'}</span>}
        </div>

        {/* 画像カルーセル */}
        <ImageCarousel top={354} left={37} />

        {/* 提供者名 */}
        <span className={styles.providerName}>{item?.providerName || '提供団体'}</span>
        <span className={styles.providerSuffix}>様ご提供</span>

        {/* 商品名 */}
        <span className={styles.itemName}>{item?.name || '品物情報を取得中です。'}</span>

        {/* メッセージラベル */}
        <span className={styles.messageLabel}>ご提供元様へのメッセージ</span>

        {/* メッセージ入力エリア */}
        <textarea
          className={styles.messageInput}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />

        {errorMessage && <p className={styles.errorText}>{errorMessage}</p>}

        <div style={{ height: 380 }} />
      </div>

      {/* フッター */}
      <div className={styles.footer}>
        {/* 提供依頼を送信 ボタン */}
        <button
          type="button"
          className={styles.submitBtn}
          onClick={handleSubmit}
          disabled={isSubmitting}
        >
          <span className={styles.submitBtnText}>{isSubmitting ? '送信中...' : '提供依頼を送信'}</span>
        </button>
      </div>
    </div>
  );
};

export default DonationRequestScreen;
