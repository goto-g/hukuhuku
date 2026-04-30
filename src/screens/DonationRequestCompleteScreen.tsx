import { useNavigate } from 'react-router-dom';
import React from 'react';
import Header from '../components/Header';
import styles from './css/DonationRequestCompleteScreen.module.css';

const DonationRequestCompleteScreen: React.FC = () => {
  const navigate = useNavigate();
  return (
  <div className={styles.screen}>
    <Header />

    {/* 完了サークル */}
    <div className={styles.completeCircle}>
      <span className={styles.completeIcon}>✓</span>
    </div>

    {/* 完了メッセージ */}
    <span className={styles.completeMessage}>送信が完了しました</span>

    {/* フッター */}
    <div className={styles.footer}>
      {/* 一覧へ ボタン */}
      <div className={styles.listBtn} onClick={() => navigate('/requests')}>
        <span className={styles.listBtnText}>一覧へ</span>
      </div>
    </div>
  </div>
  );
};

export default DonationRequestCompleteScreen;
