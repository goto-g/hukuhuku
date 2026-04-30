import React, { useEffect, useState } from 'react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import Header from '../components/Header';
import { useNavigate } from 'react-router-dom';
import { dataClient } from '../lib/dataClient';
import { getFavoriteItemIds, removeFavoriteItem } from '../lib/favorites';
import styles from './css/FavoriteScreen.module.css';

type FavoriteItemView = {
  id: string;
  name: string;
  description: string;
  providerName: string;
  size: string;
  imageUrl: string;
};

const getReadableErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    if (error.message.includes('No federated jwt')) {
      return '認証セッションの同期中に取得に失敗しました。もう一度お試しください。';
    }
    return error.message;
  }

  return 'お気に入り一覧の取得に失敗しました。';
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
    if (primaryError instanceof Error && primaryError.message.includes('No federated jwt')) {
      return executeGet(fallbackAuthMode);
    }
    throw primaryError;
  }
};

const FavoriteItemCard: React.FC<{
  top: number;
  item: FavoriteItemView;
  onClick: () => void;
  onRemove: () => void;
}> = ({ top, item, onClick, onRemove }) => (
  <div className={styles.card} style={{ top }} onClick={onClick}>
    <div className={styles.cardImage}>
      {item.imageUrl && <img src={item.imageUrl} alt={item.name} className={styles.cardImageContent} />}
    </div>
    <span className={styles.cardProvider}>{item.providerName}様ご提供</span>
    <span className={styles.cardName}>{item.name}</span>
    <span className={styles.cardSize}>サイズ: {item.size}</span>
    <span className={styles.cardDesc}>{item.description}</span>
    <button
      type="button"
      className={styles.removeBtn}
      onClick={(event) => {
        event.stopPropagation();
        onRemove();
      }}
    >
      解除
    </button>
  </div>
);

const FavoriteScreen: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<FavoriteItemView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const loadFavorites = async () => {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const favoriteIds = await getFavoriteItemIds();

        if (favoriteIds.length === 0) {
          setItems([]);
          return;
        }

        const records = await Promise.all(
          favoriteIds.map(async (itemId) => {
            try {
              return await getDonationItemWithAuthFallback(itemId);
            } catch {
              return null;
            }
          }),
        );

        const views = await Promise.all(
          records
            .filter((record): record is NonNullable<typeof record> => !!record)
            .map(async (record) => {
              let imageUrl = '';
              try {
                const { url } = await getUrl({ path: record.imagePath });
                imageUrl = url.toString();
              } catch {
                imageUrl = '';
              }

              return {
                id: record.id,
                name: record.name,
                description: record.description,
                providerName: record.providerName || '提供団体',
                size: record.size || '未設定',
                imageUrl,
              };
            }),
        );

        setItems(views);
      } catch (error) {
        setErrorMessage(getReadableErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    };

    void loadFavorites();
  }, []);

  const handleRemoveFavorite = async (itemId: string) => {
    await removeFavoriteItem(itemId);
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  return (
    <div className={styles.screen}>
      <Header />

      <div className={styles.contentBg} />

      <div className={styles.scrollArea}>
        <h2 className={styles.pageTitle}>お気に入りページ</h2>

        {isLoading && <p className={styles.statusText}>読み込み中...</p>}
        {!isLoading && errorMessage && <p className={styles.errorText}>{errorMessage}</p>}
        {!isLoading && !errorMessage && items.length === 0 && (
          <p className={styles.statusText}>お気に入りに登録された提供品はありません。</p>
        )}

        {!isLoading && !errorMessage && items.length > 0 && (
          <div
            className={styles.cardsContainer}
            style={{ height: Math.max(170, items.length * 185) }}
          >
            {items.map((item, index) => (
              <FavoriteItemCard
                key={item.id}
                top={index * 185}
                item={item}
                onClick={() => navigate(`/items/${item.id}`)}
                onRemove={() => void handleRemoveFavorite(item.id)}
              />
            ))}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.footerPrevBtn} onClick={() => navigate('/items')}>
          <span className={styles.footerBtnText}>一覧へ</span>
        </div>
      </div>
    </div>
  );
};

export default FavoriteScreen;
