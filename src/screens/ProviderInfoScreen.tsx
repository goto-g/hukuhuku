import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import {
  getProviderReviewModelError,
  hasProviderReviewModel,
  listProviderReviews,
} from '../lib/providerReviews';
import styles from './css/ProviderInfoScreen.module.css';

const providerName = '〇〇〇〇会';

const ProviderInfoScreen: React.FC = () => {
  const navigate = useNavigate();
  const [reviews, setReviews] = useState<Array<{ id: string; comment: string }>>([]);;
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const loadReviews = async () => {
      if (!hasProviderReviewModel) {
        setErrorMessage(getProviderReviewModelError());
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage('');

      try {
        const items = (await listProviderReviews(providerName)).map((review) => ({
          id: review.id,
          comment: review.comment,
        }));
        setReviews(items);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : '口コミ一覧の取得に失敗しました。');
      } finally {
        setIsLoading(false);
      }
    };

    void loadReviews();
  }, []);

  return (
    <div className={styles.screen}>
      <Header />

      <div className={styles.contentBg} />

      <div className={styles.scrollArea}>
        <h2 className={styles.pageTitle}>提供者情報</h2>

        <div className={styles.summaryCard}>
          <p className={styles.providerName}>{providerName}</p>
          <p className={styles.reviewCount}>口コミ総数: {reviews.length}件</p>
        </div>

        {isLoading && <p className={styles.statusText}>読み込み中...</p>}

        {!isLoading && errorMessage && (
          <p className={styles.errorText}>{errorMessage}</p>
        )}

        {!isLoading && !errorMessage && reviews.length === 0 && (
          <p className={styles.statusText}>口コミはまだありません。</p>
        )}

        {!isLoading && !errorMessage && reviews.length > 0 && (
          <div
            className={styles.cardsContainer}
            style={{ height: Math.max(140, reviews.length * 145) }}
          >
            {reviews.map((review, index) => (
              <div key={review.id} className={styles.reviewCard} style={{ top: index * 145 }}>
                <span className={styles.reviewNumber}>口コミ {reviews.length - index}</span>
                <span className={styles.reviewText}>{review.comment}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        <button type="button" className={styles.footerBtn} onClick={() => navigate('/items')}>
          提供品一覧へ
        </button>
      </div>
    </div>
  );
};

export default ProviderInfoScreen;
