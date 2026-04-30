import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './css/ReceptionConfirmScreen.module.css';

const ReceptionConfirmScreen: React.FC = () => {
  const navigate = useNavigate();
  return (
  <div className={styles.screen}>
    {/* カメラビューファインダー（全画面） */}
    <div className={styles.cameraView} />

    {/* カメラアイコン */}
    <span className={styles.cameraIcon}>📷</span>

    {/* シャッターボタン */}
    <div className={styles.shutterBtn} />

    {/* 確認ダイアログ */}
    <div className={styles.dialog}>
      {/* ダイアログメッセージ */}
      <span className={styles.dialogMessage}>
        次の品目が読込まれました。受領処理を確定させますか？
      </span>

      {/* スキャン済みアイテム一覧 */}
      <span className={styles.dialogItems}>
        ・ ●●●●●●●<br />
        ・ ●●●●●●●<br />
        ・ ●●●●●●●
      </span>

      {/* はい ボタン */}
      <div className={styles.dialogYesBtn} onClick={() => navigate('/review')}>
        <span className={styles.dialogBtnText}>はい</span>
      </div>

      {/* いいえ ボタン */}
      <div className={styles.dialogNoBtn} onClick={() => navigate('/reception')}>
        <span className={styles.dialogBtnText}>いいえ</span>
      </div>
    </div>
  </div>
  );
};

export default ReceptionConfirmScreen;
