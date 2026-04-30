import { getCurrentUser } from 'aws-amplify/auth';

const FAVORITE_ITEM_IDS_KEY_PREFIX = 'favoriteDonationItemIds';

const parseFavoriteIds = (rawValue: string | null): string[] => {
  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((value): value is string => typeof value === 'string');
  } catch {
    return [];
  }
};

const getFavoriteStorageKey = async (): Promise<string> => {
  try {
    const user = await getCurrentUser();
    return `${FAVORITE_ITEM_IDS_KEY_PREFIX}:${user.userId}`;
  } catch {
    return `${FAVORITE_ITEM_IDS_KEY_PREFIX}:guest`;
  }
};

export const getFavoriteItemIds = async (): Promise<string[]> => {
  if (typeof window === 'undefined') {
    return [];
  }

  const storageKey = await getFavoriteStorageKey();
  return parseFavoriteIds(window.localStorage.getItem(storageKey));
};

const saveFavoriteItemIds = async (ids: string[]) => {
  const storageKey = await getFavoriteStorageKey();
  window.localStorage.setItem(storageKey, JSON.stringify(ids));
};

export const isFavoriteItem = async (itemId: string): Promise<boolean> => {
  const currentIds = await getFavoriteItemIds();
  return currentIds.includes(itemId);
};

export const toggleFavoriteItem = async (itemId: string): Promise<boolean> => {
  const currentIds = await getFavoriteItemIds();
  const exists = currentIds.includes(itemId);

  if (exists) {
    const nextIds = currentIds.filter((id) => id !== itemId);
    await saveFavoriteItemIds(nextIds);
    return false;
  }

  await saveFavoriteItemIds([itemId, ...currentIds]);
  return true;
};

export const removeFavoriteItem = async (itemId: string): Promise<void> => {
  const currentIds = await getFavoriteItemIds();
  const nextIds = currentIds.filter((id) => id !== itemId);
  await saveFavoriteItemIds(nextIds);
};
