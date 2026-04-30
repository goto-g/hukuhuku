const SESSION_USER_ID_KEY = 'lastSignedInUserId';

export const getSessionUserId = (): string => {
  if (typeof window === 'undefined') {
    return '';
  }

  return window.localStorage.getItem(SESSION_USER_ID_KEY) || '';
};

export const setSessionUserId = (userId: string) => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(SESSION_USER_ID_KEY, userId);
};

export const clearSessionUserId = () => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(SESSION_USER_ID_KEY);
};
