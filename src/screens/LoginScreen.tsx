import React, { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { confirmSignIn, signIn, signOut } from 'aws-amplify/auth';
import { useAuth } from '../context/AuthContext';
import { setSessionUserId } from '../lib/sessionUserId';
import styles from './css/LoginScreen.module.css';

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'ログインに失敗しました。入力内容を確認してください。';
};

const LoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { handleLoginSuccess, isAuthenticated, isAuthResolved } = useAuth();

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [requiresNewPassword, setRequiresNewPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (isAuthResolved && isAuthenticated) {
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/items';
      navigate(from, { replace: true });
    }
  }, [isAuthResolved, isAuthenticated, location.state, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      if (requiresNewPassword) {
        if (!newPassword) {
          setErrorMessage('新しいパスワードを入力してください。');
          setStatusMessage('');
          return;
        }

        setStatusMessage('新しいパスワードを設定しています...');

        const confirmResult = await confirmSignIn({
          challengeResponse: newPassword,
        });

        if (confirmResult.isSignedIn) {
          setSessionUserId(userId.trim());
          setStatusMessage('パスワードを更新してログインしました。');
          setRequiresNewPassword(false);
          setNewPassword('');
          handleLoginSuccess();
          const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/items';
          navigate(from, { replace: true });
        } else {
          setStatusMessage(`追加の認証が必要です: ${confirmResult.nextStep.signInStep}`);
        }

        return;
      }

      const username = userId.trim();
      if (!username || !password) {
        setErrorMessage('ユーザーIDとパスワードを入力してください。');
        setStatusMessage('');
        return;
      }

      setStatusMessage('ログイン中です...');

      const result = await signIn({ username, password });

      if (result.isSignedIn) {
        setSessionUserId(username);
        setStatusMessage('ログインに成功しました。');
        setRequiresNewPassword(false);
        setNewPassword('');
        handleLoginSuccess();
        const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/items';
        navigate(from, { replace: true });
      } else if (result.nextStep.signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') {
        setRequiresNewPassword(true);
        setStatusMessage('初回ログインです。新しいパスワードを入力して確定してください。');
      } else {
        setStatusMessage(`追加の認証が必要です: ${result.nextStep.signInStep}`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('already a signed in user')) {
        await signOut();
        setErrorMessage('既存セッションをログアウトしました。もう一度ログインしてください。');
        setStatusMessage('');
        return;
      }

      setErrorMessage(getErrorMessage(error));
      setStatusMessage('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className={styles.screen} onSubmit={handleSubmit}>
      {/* ユーザーID ラベル */}
      <label className={styles.userIdLabel} htmlFor="userId">ユーザーID</label>
      {/* ユーザーID インプット */}
      <input
        id="userId"
        className={styles.userIdInput}
        value={userId}
        onChange={(e) => {
          setUserId(e.target.value);
          setRequiresNewPassword(false);
          setNewPassword('');
        }}
        autoComplete="username"
        disabled={isSubmitting}
      />

      {/* パスワード ラベル */}
      <label className={styles.passwordLabel} htmlFor="password">パスワード</label>
      {/* パスワード インプット */}
      <input
        id="password"
        type="password"
        className={styles.passwordInput}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setRequiresNewPassword(false);
          setNewPassword('');
        }}
        autoComplete="current-password"
        disabled={isSubmitting}
      />

      {requiresNewPassword && (
        <>
          <label className={styles.newPasswordLabel} htmlFor="newPassword">新しいパスワード</label>
          <input
            id="newPassword"
            type="password"
            className={styles.newPasswordInput}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            disabled={isSubmitting}
          />
        </>
      )}

      {(statusMessage || errorMessage) && (
        <p className={errorMessage ? styles.errorMessage : styles.statusMessage}>
          {errorMessage || statusMessage}
        </p>
      )}

      {/* ログイン ボタン */}
      <button
        type="submit"
        className={styles.loginButton}
        disabled={isSubmitting}
      >
        <span className={styles.loginButtonText}>
          {isSubmitting ? '処理中...' : requiresNewPassword ? '新パスワード確定' : 'ログイン'}
        </span>
      </button>
    </form>
  );
};

export default LoginScreen;
