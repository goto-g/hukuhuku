import React, { useState } from 'react';
import type { FormEvent } from 'react';
import { updatePassword } from 'aws-amplify/auth';
import Header from '../components/Header';
import { useNavigate } from 'react-router-dom';
import styles from './css/MyPageScreen.module.css';

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

const MyPageScreen: React.FC = () => {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isPasswordFormOpen, setIsPasswordFormOpen] = useState(false);

  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordErrorMessage, setPasswordErrorMessage] = useState('');

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setPasswordMessage('');
    setPasswordErrorMessage('');

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordErrorMessage('パスワード変更に必要な項目をすべて入力してください。');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordErrorMessage('新しいパスワードが一致しません。');
      return;
    }

    setIsUpdatingPassword(true);

    try {
      await updatePassword({
        oldPassword: currentPassword,
        newPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMessage('パスワードを更新しました。');
    } catch (error) {
      setPasswordErrorMessage(getErrorMessage(error, 'パスワードの更新に失敗しました。'));
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className={styles.screen}>
      <Header />

      <div className={styles.contentBg} />

      <div className={styles.scrollArea}>
        <h2 className={styles.pageTitle}>マイページ</h2>

        <div className={styles.formCard}>
          <button
            type="button"
            className={styles.toggleButton}
            onClick={() => setIsPasswordFormOpen((prev) => !prev)}
          >
            {isPasswordFormOpen ? 'パスワード変更を閉じる' : 'パスワード変更を開く'}
          </button>

          {isPasswordFormOpen && (
            <form onSubmit={handlePasswordSubmit}>
              <h3 className={styles.formTitle}>パスワード変更</h3>

              <label className={styles.inputLabel} htmlFor="currentPassword">現在のパスワード</label>
              <input
                id="currentPassword"
                type="password"
                className={styles.input}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                disabled={isUpdatingPassword}
              />

              <label className={styles.inputLabel} htmlFor="newPassword">新しいパスワード</label>
              <input
                id="newPassword"
                type="password"
                className={styles.input}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                disabled={isUpdatingPassword}
              />

              <label className={styles.inputLabel} htmlFor="confirmNewPassword">新しいパスワード（確認）</label>
              <input
                id="confirmNewPassword"
                type="password"
                className={styles.input}
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
                autoComplete="new-password"
                disabled={isUpdatingPassword}
              />

              {(passwordMessage || passwordErrorMessage) && (
                <p className={passwordErrorMessage ? styles.errorMessage : styles.statusMessage}>
                  {passwordErrorMessage || passwordMessage}
                </p>
              )}

              <button type="submit" className={styles.submitButton} disabled={isUpdatingPassword}>
                {isUpdatingPassword ? '更新中...' : 'パスワード更新'}
              </button>
            </form>
          )}
        </div>

        <div style={{ height: 120 }} />
      </div>

      <div className={styles.footer}>
        <button type="button" className={styles.backButton} onClick={() => navigate('/items')}>
          提供品一覧へ
        </button>
      </div>
    </div>
  );
};

export default MyPageScreen;
