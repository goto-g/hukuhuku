import React, { useEffect, useState } from 'react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import Header from '../components/Header';
import ImageCarousel from '../components/ImageCarousel';
import { useNavigate, useParams } from 'react-router-dom';
import { dataClient } from '../lib/dataClient';
import styles from './css/DonationRequestDetailDescScreen.module.css';

type DonationItemDetail = {
  providerName: string;
  name: string;
  description: string;
  imageUrl: string;
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return '品物情報の取得に失敗しました。';
};

const getDonationItemWithAuthFallback = async (itemId: string) => {
  const session = await fetchAuthSession();
  const authModes: Array<'userPool' | 'iam'> = session.tokens?.idToken ? ['userPool', 'iam'] : ['iam', 'userPool'];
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

const DonationRequestDetailDescScreen: React.FC = () => {
  const navigate = useNavigate();
  const { itemId } = useParams<{ itemId: string }>();
  const [item, setItem] = useState<DonationItemDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const loadItem = async () => {
      if (!itemId) {
        setItem(null);
        setErrorMessage('対象の品物が選択されていません。');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage('');

      try {
        const data = await getDonationItemWithAuthFallback(itemId);
        let imageUrl = '';
        try {
          const { url } = await getUrl({ path: data.imagePath });
          imageUrl = url.toString();
        } catch {
          imageUrl = '';
        }

        setItem({
          providerName: data.providerName || '提供団体',
          name: data.name,
          description: data.description,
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

  return (
    <div className={styles.screen}>
      <Header />

      {/* スクロール可能コンテンツ */}
      <div className={styles.scrollArea}>
        {/* ご提供品画像（大） */}
        <div className={styles.mainImage}>
          {item?.imageUrl
            ? <img src={item.imageUrl} alt={item.name} className={styles.mainImageContent} />
            : <span className={styles.imageFallbackText}>{isLoading ? '読み込み中...' : '画像なし'}</span>}
        </div>

        {/* 画像カルーセル */}
        <ImageCarousel top={333} left={30} />

        {/* 提供者名 */}
        <span className={styles.providerName}>{item?.providerName || '提供団体'}</span>
        <span className={styles.providerSuffix}>様ご提供</span>

        {/* 商品名 */}
        <span className={styles.itemName}>{item?.name || '依頼詳細'}</span>

        {/* 説明文 */}
        <span className={styles.itemDesc}>{item?.description || (isLoading ? '読み込み中です。' : '')}</span>

        {errorMessage && <p className={styles.errorText}>{errorMessage}</p>}

        <div style={{ height: 200 }} />
      </div>

      {/* フッター */}
      <div className={styles.footer}>
        {/* メッセージ確認 ボタン */}
        <div className={styles.msgBtn} onClick={() => navigate(`/requests/${itemId}/messages`)}>
          <span className={styles.msgBtnText}>メッセージ確認</span>
        </div>
      </div>
    </div>
  );
};

export default DonationRequestDetailDescScreen;
