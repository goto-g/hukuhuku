import React, { useState } from 'react';
import Header from '../components/Header';
import { useNavigate } from 'react-router-dom';
import {
  addProviderReview,
  getProviderReviewModelError,
  hasProviderReviewModel,
} from '../lib/providerReviews';
import styles from './css/ReviewInputScreen.module.css';

const providerName = '〇〇〇〇会';

const ReviewInputScreen: React.FC = () => {
  const navigate = useNavigate();
  const [comment, setComment] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!hasProviderReviewModel) {
      setErrorMessage(getProviderReviewModelError());
      return;
    }

    if (!comment.trim()) {
      setErrorMessage('取引の感想を入力してください。');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await addProviderReview(providerName, comment.trim());
      setComment('');
      navigate('/provider');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '口コミの保存に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.screen}>
      <Header />

      <div className={styles.contentBg} />

      <div className={styles.scrollArea}>
        <span className={styles.providerLabel}>{providerName} 様への口コミ</span>
        <span className={styles.messageLabel}>取引の感想</span>

        <textarea
          className={styles.messageInput}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="取引の感想をご記入ください。"
        />

        {errorMessage && <p className={styles.errorText}>{errorMessage}</p>}
        <div style={{ height: 320 }} />
      </div>

      <div className={styles.footer}>
        <button type="button" className={styles.submitBtn} onClick={() => void handleSubmit()} disabled={isSubmitting}>
          <span className={styles.submitBtnText}>{isSubmitting ? '登録中' : '登録'}</span>
        </button>
      </div>
    </div>
  );
};

export default ReviewInputScreen;
