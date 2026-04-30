import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './css/ReceptionScreen.module.css';

const ReceptionScreen: React.FC = () => {
  const navigate = useNavigate();
  return (
  <div className={styles.screen}>
    {/* カメラビューファインダー（全画面） */}
    <div className={styles.cameraView} />

    {/* カメラアイコン */}
    <span className={styles.cameraIcon}>📷</span>

    {/* シャッターボタン */}
    <div className={styles.shutterBtn} onClick={() => navigate('/reception/confirm')} />
  </div>
  );
};

export default ReceptionScreen;
