import React from 'react';
import Header from '../components/Header';
import styles from './css/DonationRequestDetailMsgScreen.module.css';

const MessageCard: React.FC<{ top: number }> = ({ top }) => (
  <div className={styles.messageCard} style={{ top }}>
    {/* 送信者名 */}
    <span className={styles.messageSender}>ほげほげの会</span>
    <span className={styles.messageSenderSuffix}>様からのメッセージ</span>
    {/* タイムスタンプ */}
    <span className={styles.messageTimestamp}>●●●●年●●月●●日 ●時●分 ごろ</span>
    {/* メッセージ本文 */}
    <span className={styles.messageBody}>〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇〇</span>
  </div>
);

const DonationRequestDetailMsgScreen: React.FC = () => (
  <div className={styles.screen}>
    <Header />

    {/* スクロール可能コンテンツ */}
    <div className={styles.scrollArea}>
      {/* ご提供品画像（大） */}
      <div className={styles.mainImage} />

      {/* メッセージ送信 ボタン */}
      <div className={styles.sendBtn}>
        <span className={styles.sendBtnText}>メッセージ送信</span>
      </div>

      {/* メッセージカード */}
      <MessageCard top={414} />
      <MessageCard top={583} />

      <div style={{ height: 200 }} />
    </div>

    {/* フッター */}
    <div className={styles.footer}>
      {/* 前へ ボタン */}
      <div className={styles.footerPrevBtn}>
        <span className={styles.footerBtnText}>前へ</span>
      </div>
      {/* ページ表示 */}
      <span className={styles.footerPageText}>〇〇 / 〇〇 ページ</span>
      {/* 次へ ボタン */}
      <div className={styles.footerNextBtn}>
        <span className={styles.footerBtnText}>次へ</span>
      </div>
    </div>
  </div>
);

export default DonationRequestDetailMsgScreen;
