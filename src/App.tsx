import React, { useEffect, useState } from 'react';
import {
  createBrowserRouter,
  matchPath,
  Navigate,
  Outlet,
  RouterProvider,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { getCurrentUser, signOut } from 'aws-amplify/auth';
import styles from './css/App.module.css';
import { clearSessionUserId } from './lib/sessionUserId';
import AuthContext, { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginScreen from './screens/LoginScreen';
import DonationItemListScreen from './screens/DonationItemListScreen';
import DonationItemRegisterScreen from './screens/DonationItemRegisterScreen';
import DonationItemRegisterCompleteScreen from './screens/DonationItemRegisterCompleteScreen';
import DonationRequestListScreen from './screens/DonationRequestListScreen';
import DonationRequestDetailDescScreen from './screens/DonationRequestDetailDescScreen';
import DonationRequestDetailMsgScreen from './screens/DonationRequestDetailMsgScreen';
import ReceptionScreen from './screens/ReceptionScreen';
import ReceptionConfirmScreen from './screens/ReceptionConfirmScreen';
import ItemDetailScreen from './screens/ItemDetailScreen';
import DonationRequestScreen from './screens/DonationRequestScreen';
import DonationRequestCompleteScreen from './screens/DonationRequestCompleteScreen';
import FavoriteScreen from './screens/FavoriteScreen';
import MyPageScreen from './screens/MyPageScreen';
import ReviewInputScreen from './screens/ReviewInputScreen';
import ProviderInfoScreen from './screens/ProviderInfoScreen';

// 画面セレクター用のルート定義（routePath: マッチング用、navPath: ナビゲーション用）
const screenRoutes: Array<{
  label: string;
  routePath: string;
  navPath: string;
  protected: boolean;
}> = [
  { label: '01 ログイン', routePath: '/login', navPath: '/login', protected: false },
  { label: '02 提供品一覧', routePath: '/items', navPath: '/items', protected: true },
  { label: '03 提供品登録', routePath: '/items/register', navPath: '/items/register', protected: true },
  { label: '04 登録完了', routePath: '/items/register/complete', navPath: '/items/register/complete', protected: true },
  { label: '05 提供依頼一覧', routePath: '/requests', navPath: '/requests', protected: true },
  { label: '06 依頼詳細（説明）', routePath: '/requests/:itemId', navPath: '/requests/demo', protected: true },
  { label: '07 依頼詳細（メッセージ）', routePath: '/requests/:itemId/messages', navPath: '/requests/demo/messages', protected: true },
  { label: '08 受領処理', routePath: '/reception', navPath: '/reception', protected: true },
  { label: '09 受領確認', routePath: '/reception/confirm', navPath: '/reception/confirm', protected: true },
  { label: '10 個別提供品詳細', routePath: '/items/:itemId', navPath: '/items/demo', protected: true },
  { label: '11 提供依頼', routePath: '/items/:itemId/request', navPath: '/items/demo/request', protected: true },
  { label: '12 依頼完了', routePath: '/items/:itemId/request/complete', navPath: '/items/demo/request/complete', protected: true },
  { label: '13 お気に入りページ', routePath: '/favorites', navPath: '/favorites', protected: true },
  { label: '14 マイページ', routePath: '/mypage', navPath: '/mypage', protected: true },
  { label: '15 口コミ入力', routePath: '/review', navPath: '/review', protected: true },
  { label: '16 提供者情報', routePath: '/provider', navPath: '/provider', protected: true },
];

const AppLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isAuthResolved } = useAuth();

  const currentIndex = screenRoutes.findIndex(
    (r) => matchPath({ path: r.routePath, end: true }, location.pathname),
  );

  return (
    <div className={styles.container}>
      {/* 画面セレクター */}
      <div className={styles.screenSelector}>
        {screenRoutes.map((s, i) => (
          <button
            key={s.navPath}
            onClick={() => navigate(s.navPath)}
            disabled={s.protected && !isAuthenticated}
            className={currentIndex === i
              ? `${styles.screenButton} ${styles.screenButtonActive}`
              : styles.screenButton}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* 画面プレビュー */}
      <div className={styles.screenPreview}>
        {!isAuthResolved
          ? <p className={styles.authHint}>認証状態を確認しています。</p>
          : <Outlet />}
      </div>

      <p className={styles.screenIndicator}>
        {currentIndex >= 0
          ? `${currentIndex + 1} / ${screenRoutes.length}　${screenRoutes[currentIndex].label}`
          : `- / ${screenRoutes.length}`}
      </p>

      {!isAuthenticated && isAuthResolved && (
        <p className={styles.authHint}>ログイン後に他の画面を操作できます。</p>
      )}
    </div>
  );
};

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/login" replace /> },
      { path: 'login', element: <LoginScreen /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'items', element: <DonationItemListScreen /> },
          { path: 'items/register', element: <DonationItemRegisterScreen /> },
          { path: 'items/register/complete', element: <DonationItemRegisterCompleteScreen /> },
          { path: 'items/:itemId', element: <ItemDetailScreen /> },
          { path: 'items/:itemId/request', element: <DonationRequestScreen /> },
          { path: 'items/:itemId/request/complete', element: <DonationRequestCompleteScreen /> },
          { path: 'requests', element: <DonationRequestListScreen /> },
          { path: 'requests/:itemId', element: <DonationRequestDetailDescScreen /> },
          { path: 'requests/:itemId/messages', element: <DonationRequestDetailMsgScreen /> },
          { path: 'reception', element: <ReceptionScreen /> },
          { path: 'reception/confirm', element: <ReceptionConfirmScreen /> },
          { path: 'favorites', element: <FavoriteScreen /> },
          { path: 'mypage', element: <MyPageScreen /> },
          { path: 'review', element: <ReviewInputScreen /> },
          { path: 'provider', element: <ProviderInfoScreen /> },
        ],
      },
    ],
  },
]);

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthResolved, setIsAuthResolved] = useState(false);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        await getCurrentUser();
        setIsAuthenticated(true);
      } catch {
        setIsAuthenticated(false);
      } finally {
        setIsAuthResolved(true);
      }
    };

    void restoreSession();
  }, []);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setIsAuthResolved(true);
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } finally {
      clearSessionUserId();
      setIsAuthenticated(false);
      setIsAuthResolved(true);
    }
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, isAuthResolved, handleLoginSuccess, handleLogout }}>
      <RouterProvider router={router} />
    </AuthContext.Provider>
  );
};

export default App;
