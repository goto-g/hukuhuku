import React, { useEffect, useState } from 'react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import outputs from '../../amplify_outputs.json';
import Header from '../components/Header';
import { useNavigate } from 'react-router-dom';
import { dataClient } from '../lib/dataClient';
import styles from './css/DonationRequestListScreen.module.css';

type RequestCardView = {
  id: string;
  message: string;
  itemId: string;
  itemName: string;
  providerName: string;
  imageUrl: string;
  createdAt: string;
};

const hasDonationRequestModel = Boolean(
  (outputs as {
    data?: { model_introspection?: { models?: Record<string, unknown> } };
  }).data?.model_introspection?.models?.DonationRequest,
);

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    if (
      error.message.includes('Cannot query field "listDonationRequests"')
      || error.message.includes('Cannot query field "createDonationRequest"')
    ) {
      return 'DonationRequest モデルがバックエンドに反映されていません。Amplifyを再デプロイしてamplify_outputs.jsonを更新してください。';
    }

    return error.message;
  }
  return '提供依頼一覧の取得に失敗しました。';
};

const resolveAuthModes = async (): Promise<Array<'userPool' | 'iam'>> => {
  const session = await fetchAuthSession();
  return session.tokens?.idToken ? ['userPool', 'iam'] : ['iam', 'userPool'];
};

const loadDonationRequests = async () => {
  const authModes = await resolveAuthModes();
  let lastError: unknown;

  for (const authMode of authModes) {
    try {
      const result = await dataClient.models.DonationRequest.list({ authMode });
      if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].message);
      }
      return result.data;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
};

const loadDonationItemById = async (itemId: string) => {
  const authModes = await resolveAuthModes();
  let lastError: unknown;

  for (const authMode of authModes) {
    try {
      const result = await dataClient.models.DonationItem.get({ id: itemId }, { authMode });
      if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].message);
      }
      if (!result.data) {
        throw new Error('紐付く品物が見つかりません。');
      }
      return result.data;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
};

const DonationRequestCard: React.FC<{
  top: number;
  request: RequestCardView;
  onClick: () => void;
}> = ({ top, request, onClick }) => (
  <div className={styles.card} style={{ top }} onClick={onClick}>
    {/* 商品画像 */}
    <div className={styles.cardImage}>
      {request.imageUrl && (
        <img src={request.imageUrl} alt={request.itemName} className={styles.cardImageContent} />
      )}
    </div>
    {/* 提供者名 */}
    <span className={styles.cardProvider}>{request.providerName}様ご提供</span>
    {/* 商品名 */}
    <span className={styles.cardName}>{request.itemName}</span>
    {/* 説明文 */}
    <span className={styles.cardDesc}>{request.message}</span>
  </div>
);

const DonationRequestListScreen: React.FC = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<RequestCardView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!hasDonationRequestModel) {
        setIsLoading(false);
        setErrorMessage('DonationRequest モデルがバックエンドに反映されていません。');
        return;
      }

      setIsLoading(true);
      setErrorMessage('');

      try {
        const requestRows = await loadDonationRequests();
        const sorted = [...requestRows].sort((a, b) => {
          const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
          const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
          return bTime - aTime;
        });

        const viewRows = await Promise.all(
          sorted.map(async (request) => {
            try {
              const item = await loadDonationItemById(request.itemId);
              let imageUrl = '';
              try {
                const { url } = await getUrl({ path: item.imagePath });
                imageUrl = url.toString();
              } catch {
                imageUrl = '';
              }

              return {
                id: request.id,
                message: request.message,
                itemId: request.itemId,
                itemName: item.name,
                providerName: item.providerName || '提供団体',
                imageUrl,
                createdAt: request.createdAt || '',
              };
            } catch {
              return {
                id: request.id,
                message: request.message,
                itemId: request.itemId,
                itemName: '取得できませんでした',
                providerName: '提供団体',
                imageUrl: '',
                createdAt: request.createdAt || '',
              };
            }
          }),
        );

        setRequests(viewRows);
      } catch (error) {
        setErrorMessage(getErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, []);

  return (
    <div className={styles.screen}>
      <Header />

      {/* メインコンテンツ背景 */}
      <div className={styles.contentBg} />

      {/* カード */}
      <div className={styles.scrollArea}>
        {isLoading && <p className={styles.statusText}>読み込み中...</p>}
        {!isLoading && errorMessage && <p className={styles.errorText}>{errorMessage}</p>}
        {!isLoading && !errorMessage && requests.length === 0 && (
          <p className={styles.statusText}>提供依頼はまだありません。</p>
        )}
        {!isLoading && !errorMessage && requests.map((request, index) => (
          <DonationRequestCard
            key={request.id}
            top={index * 190 + 11}
            request={request}
            onClick={() => navigate(`/requests/${request.itemId}`)}
          />
        ))}
        <div style={{ height: Math.max(20, requests.length * 190 + 20) }} />
      </div>

      {/* フッター */}
      <div className={styles.footer}>
        {/* 前へ ボタン */}
        <div className={styles.footerPrevBtn}>
          <span className={styles.footerBtnText}>前へ</span>
        </div>
        {/* ページ表示 */}
        <span className={styles.footerPageText}>1 / 1 ページ</span>
        {/* 次へ ボタン */}
        <div className={styles.footerNextBtn}>
          <span className={styles.footerBtnText}>次へ</span>
        </div>
      </div>
    </div>
  );
};

export default DonationRequestListScreen;
