import React, { useEffect, useState } from 'react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import Header from '../components/Header';
import ImageCarousel from '../components/ImageCarousel';
import { useNavigate, useParams } from 'react-router-dom';
import { dataClient } from '../lib/dataClient';
import { isFavoriteItem, toggleFavoriteItem } from '../lib/favorites';
import styles from './css/ItemDetailScreen.module.css';

type DonationItemDetail = {
  providerName: string;
  name: string;
  description: string;
  imageUrl: string;
  size: string;
  gender: string;
  category: string;
};

const genderLabelMap: Record<string, string> = {
  MENS: 'メンズ',
  LADIES: 'レディース',
  UNISEX: 'ユニセックス',
};

const categoryLabelMap: Record<string, string> = {
  OUTER: 'アウター',
  TOPS: 'トップス',
  BOTTOMS: 'ボトムス',
  INNER: 'インナー',
  OTHERS: 'その他',
};

const getGenderLabel = (gender: string) => genderLabelMap[gender] || '未設定';

const getCategoryLabel = (category: string) => categoryLabelMap[category] || '未設定';

const getDetailErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    if (error.message.includes('Not Authorized to access getDonationItem on type Query')) {
      return '提供品詳細の取得権限が不足しています。認証方式を切り替えて再取得してください。';
    }
    return error.message;
  }

  return '提供品詳細の取得に失敗しました。';
};

const getDonationItemWithAuthFallback = async (itemId: string) => {
  const session = await fetchAuthSession();
  const primaryAuthMode = session.tokens?.idToken ? 'userPool' : 'iam';
  const fallbackAuthMode = primaryAuthMode === 'userPool' ? 'iam' : 'userPool';

  const executeGet = async (authMode: 'userPool' | 'iam') => {
    const result = await dataClient.models.DonationItem.get(
      { id: itemId },
      { authMode },
    );

    if (result.errors && result.errors.length > 0) {
      throw new Error(result.errors[0].message);
    }

    if (!result.data) {
      throw new Error('選択された提供品が見つかりません。');
    }

    return result.data;
  };

  try {
    return await executeGet(primaryAuthMode);
  } catch (primaryError) {
    if (
      primaryError instanceof Error
      && (primaryError.message.includes('No federated jwt')
        || primaryError.message.includes('Not Authorized to access getDonationItem on type Query'))
    ) {
      return executeGet(fallbackAuthMode);
    }
    throw primaryError;
  }
};

const ItemDetailScreen: React.FC = () => {
  const navigate = useNavigate();
  const { itemId: currentItemId } = useParams<{ itemId: string }>();
  const [item, setItem] = useState<DonationItemDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    const syncFavoriteState = async () => {
      if (!currentItemId) {
        setIsFavorite(false);
        return;
      }

      setIsFavorite(await isFavoriteItem(currentItemId));
    };

    void syncFavoriteState();
  }, [currentItemId]);

  useEffect(() => {
    const loadItem = async () => {
      const itemId = currentItemId;

      if (!itemId) {
        setItem(null);
        setIsLoading(false);
        setErrorMessage('提供品一覧からアイテムを選択してください。');
        return;
      }

      setIsLoading(true);
      setErrorMessage('');

      try {
        const data = await getDonationItemWithAuthFallback(itemId);

        let imageUrl = '';
        try {
          const result = await getUrl({ path: data.imagePath });
          imageUrl = result.url.toString();
        } catch {
          imageUrl = '';
        }

        setItem({
          providerName: data.providerName || '提供団体',
          name: data.name,
          description: data.description,
          imageUrl,
          size: data.size || '未設定',
          gender: data.gender || '',
          category: data.category || '',
        });
      } catch (error) {
        setItem(null);
        setErrorMessage(getDetailErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    };

    void loadItem();
  }, [currentItemId]);

  const handleToggleFavorite = async () => {
    if (!currentItemId) {
      return;
    }

    const next = await toggleFavoriteItem(currentItemId);
    setIsFavorite(next);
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
        <ImageCarousel top={348} left={30} />

        {/* 提供者名 */}
        <span className={styles.providerName}>{item?.providerName || '提供団体'}</span>
        <span className={styles.providerSuffix}>様ご提供</span>

        {/* 商品名 */}
        <span className={styles.itemName}>{item?.name || '提供品詳細'}</span>

        {/* サイズ・性別・カテゴリー */}
        <div className={styles.metaList}>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>サイズ</span>
            <span className={styles.metaValue}>{item?.size || '未設定'}</span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>性別</span>
            <span className={styles.metaValue}>{item ? getGenderLabel(item.gender) : '未設定'}</span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>カテゴリー</span>
            <span className={styles.metaValue}>{item ? getCategoryLabel(item.category) : '未設定'}</span>
          </div>
        </div>

        {/* 説明文 */}
        <span className={styles.itemDesc}>{item?.description || (isLoading ? '読み込み中です。' : '')}</span>

        {errorMessage && <p className={styles.errorText}>{errorMessage}</p>}

        <div style={{ height: 200 }} />
      </div>

      {/* フッター */}
      <div className={styles.footer}>
        <button
          type="button"
          className={isFavorite ? `${styles.favoriteBtn} ${styles.favoriteBtnActive}` : styles.favoriteBtn}
          onClick={() => void handleToggleFavorite()}
        >
          <span className={styles.favoriteBtnText}>{isFavorite ? 'お気に入り済み' : 'お気に入り'}</span>
        </button>

        {/* 提供依頼 ボタン */}
        <div className={styles.requestBtn} onClick={() => navigate(`/items/${currentItemId}/request`)}>
          <span className={styles.requestBtnText}>提供依頼</span>
        </div>
      </div>
    </div>
  );
};

export default ItemDetailScreen;
