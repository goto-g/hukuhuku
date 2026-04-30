import { useNavigate } from 'react-router-dom';
import React from 'react';
import Header from '../components/Header';
import styles from './css/DonationItemRegisterCompleteScreen.module.css';

const DonationItemRegisterCompleteScreen: React.FC = () => {
  const navigate = useNavigate();
  return (
  <div className={styles.screen}>
    <Header />

    {/* 完了サークル */}
    <div className={styles.completeCircle}>
      <span className={styles.completeIcon}>✓</span>
    </div>

    {/* 完了メッセージ */}
    <span className={styles.completeMessage}>登録が完了しました</span>

    {/* フッター */}
    <div className={styles.footer}>
      {/* 一覧へ ボタン */}
      <div className={styles.listBtn} onClick={() => navigate('/items')}>
        <span className={styles.listBtnText}>一覧へ</span>
      </div>
    </div>
  </div>
  );
};

export default DonationItemRegisterCompleteScreen;
