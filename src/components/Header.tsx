import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import styles from './css/Header.module.css';

const menuItems: { label: string; path: string }[] = [
  { label: '提供品一覧', path: '/items' },
  { label: '提供品登録', path: '/items/register' },
  { label: '提供依頼一覧', path: '/requests' },
  { label: '受領処理', path: '/reception' },
  { label: 'お気に入りページ', path: '/favorites' },
  { label: 'マイページ', path: '/mypage' },
];

const Header: React.FC = () => {
  const navigate = useNavigate();
  const { handleLogout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNavigate = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  const handleLogoutClick = () => {
    setMenuOpen(false);
    void handleLogout();
  };

  return (
    <div className={styles.header}>
      <div className={styles.headerBg} />
      <div className={styles.avatar} />
      <span className={styles.orgName}>〇〇〇〇会</span>
      <span className={styles.userName}>〇〇様</span>
      <div className={styles.menuButton} onClick={() => setMenuOpen((prev) => !prev)}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={styles.menuLine} />
        ))}
      </div>
      {menuOpen && (
        <>
          <div className={styles.menuBackdrop} onClick={() => setMenuOpen(false)} />
          <div className={styles.menuDropdown}>
            {menuItems.map((item) => (
              <div
                key={item.path}
                className={styles.menuDropdownItem}
                onClick={() => handleNavigate(item.path)}
              >
                {item.label}
              </div>
            ))}
            <div className={styles.menuDropdownDivider} />
            <div className={styles.menuDropdownItem} onClick={handleLogoutClick}>
              ログアウト
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Header;
