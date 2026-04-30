import React, { useEffect, useState } from 'react';
import { generateClient } from 'aws-amplify/api';
import { getUrl } from 'aws-amplify/storage';
import { fetchAuthSession } from 'aws-amplify/auth';
import { dataClient } from '../lib/dataClient';
import Header from '../components/Header';
import { useNavigate } from 'react-router-dom';
import styles from './css/DonationItemListScreen.module.css';

const client = generateClient();

const listDonationItemsQuery = /* GraphQL */ `
  query ListDonationItems($limit: Int, $nextToken: String) {
    listDonationItems(limit: $limit, nextToken: $nextToken) {
      items {
        id name description imagePath providerName size gender category createdAt
      }
      nextToken
    }
  }
`;

const listDonationItemsByGenderQuery = /* GraphQL */ `
  query ListDonationItemsByGender(
    $gender: DonationItemGender!
    $filter: ModelDonationItemFilterInput
    $limit: Int
    $nextToken: String
  ) {
    listDonationItemsByGender(gender: $gender, filter: $filter, limit: $limit, nextToken: $nextToken) {
      items {
        id name description imagePath providerName size gender category createdAt
      }
      nextToken
    }
  }
`;

const listDonationItemsBySizeQuery = /* GraphQL */ `
  query ListDonationItemsBySize(
    $size: DonationItemSize!
    $filter: ModelDonationItemFilterInput
    $limit: Int
    $nextToken: String
  ) {
    listDonationItemsBySize(size: $size, filter: $filter, limit: $limit, nextToken: $nextToken) {
      items {
        id name description imagePath providerName size gender category createdAt
      }
      nextToken
    }
  }
`;

const listDonationItemsByCategoryQuery = /* GraphQL */ `
  query ListDonationItemsByCategory(
    $category: DonationItemCategory!
    $filter: ModelDonationItemFilterInput
    $limit: Int
    $nextToken: String
  ) {
    listDonationItemsByCategory(category: $category, filter: $filter, limit: $limit, nextToken: $nextToken) {
      items {
        id name description imagePath providerName size gender category createdAt
      }
      nextToken
    }
  }
`;

type DonationItemView = {
  id: string;
  name: string;
  description: string;
  providerName: string;
  size: string;
  imageUrl: string;
};

type DonationItemEntity = {
  id: string;
  name: string;
  description: string;
  imagePath: string;
  providerName?: string | null;
  size?: string | null;
  gender?: string | null;
  category?: string | null;
  createdAt?: string | null;
};

type DonationItemListResult = {
  items?: Array<DonationItemEntity | null> | null;
  nextToken?: string | null;
};

type SearchParams = {
  gender: string;
  size: string;
  category: string;
};

type SearchHit = { id: string; score: number };

const QUERY_PAGE_SIZE = 200;

const genderOptions = [
  { label: '指定なし', value: '' },
  { label: 'メンズ', value: 'MENS' },
  { label: 'レディース', value: 'LADIES' },
  { label: 'ユニセックス', value: 'UNISEX' },
];

const sizeOptions = [
  { label: '指定なし', value: '' },
  { label: 'S', value: 'S' },
  { label: 'M', value: 'M' },
  { label: 'L', value: 'L' },
  { label: 'XL', value: 'XL' },
];

const categoryOptions = [
  { label: '指定なし', value: '' },
  { label: 'アウター', value: 'OUTER' },
  { label: 'トップス', value: 'TOPS' },
  { label: 'ボトムス', value: 'BOTTOMS' },
  { label: 'インナー', value: 'INNER' },
  { label: 'その他', value: 'OTHERS' },
];

const getReadableErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    if (error.message.includes('No federated jwt')) {
      return '認証セッションの同期中に取得に失敗しました。もう一度お試しください。';
    }
    return error.message;
  }
  return '提供品一覧の取得に失敗しました。';
};

const normalizeItems = (items: Array<DonationItemEntity | null> | null | undefined): DonationItemEntity[] => (
  items?.filter((item): item is DonationItemEntity => !!item) ?? []
);

const buildBackendFilter = (
  { gender, size, category }: SearchParams,
  excludeField: keyof SearchParams,
) => {
  const filter: Record<string, { eq: string }> = {};
  if (excludeField !== 'gender' && gender) filter.gender = { eq: gender };
  if (excludeField !== 'size' && size) filter.size = { eq: size };
  if (excludeField !== 'category' && category) filter.category = { eq: category };
  return Object.keys(filter).length > 0 ? filter : undefined;
};

const resolveAuthMode = async (): Promise<'userPool' | 'iam'> => {
  const session = await fetchAuthSession();
  return session.tokens?.idToken ? 'userPool' : 'iam';
};

const listItemsWithAuthFallback = async (): Promise<DonationItemEntity[]> => {
  const primaryAuthMode = await resolveAuthMode();
  const fallbackAuthMode = primaryAuthMode === 'userPool' ? 'iam' : 'userPool';

  const executeList = async (authMode: 'userPool' | 'iam') => {
    const records: DonationItemEntity[] = [];
    let nextToken: string | null | undefined;

    do {
      const result = await client.graphql<{ listDonationItems?: DonationItemListResult }>({
        query: listDonationItemsQuery,
        variables: { limit: QUERY_PAGE_SIZE, nextToken },
        authMode,
      }) as { errors?: Array<{ message: string }>; data?: { listDonationItems?: DonationItemListResult } };

      if (result.errors?.length) throw new Error(result.errors[0].message);
      const payload = result.data?.listDonationItems;
      records.push(...normalizeItems(payload?.items));
      nextToken = payload?.nextToken;
    } while (nextToken);

    return records;
  };

  try {
    return await executeList(primaryAuthMode);
  } catch (primaryError) {
    if (primaryError instanceof Error && primaryError.message.includes('No federated jwt')) {
      return executeList(fallbackAuthMode);
    }
    throw primaryError;
  }
};

const listFilteredItemsWithAuthFallback = async (params: SearchParams): Promise<DonationItemEntity[]> => {
  const primaryAuthMode = await resolveAuthMode();
  const fallbackAuthMode = primaryAuthMode === 'userPool' ? 'iam' : 'userPool';

  const executeQuery = async (authMode: 'userPool' | 'iam') => {
    if (!params.gender && !params.size && !params.category) {
      return listItemsWithAuthFallback();
    }

    let query = listDonationItemsByCategoryQuery;
    let variables: Record<string, unknown> = {
      category: params.category,
      filter: buildBackendFilter(params, 'category'),
      limit: QUERY_PAGE_SIZE,
      nextToken: null,
    };
    let resolverField = 'listDonationItemsByCategory';

    if (params.gender && !params.category) {
      query = listDonationItemsByGenderQuery;
      variables = { gender: params.gender, filter: buildBackendFilter(params, 'gender'), limit: QUERY_PAGE_SIZE, nextToken: null };
      resolverField = 'listDonationItemsByGender';
    }
    if (params.size && !params.category && !params.gender) {
      query = listDonationItemsBySizeQuery;
      variables = { size: params.size, filter: buildBackendFilter(params, 'size'), limit: QUERY_PAGE_SIZE, nextToken: null };
      resolverField = 'listDonationItemsBySize';
    }

    const records: DonationItemEntity[] = [];
    let nextToken: string | null | undefined;

    do {
      const result = await client.graphql<{
        listDonationItemsByCategory?: DonationItemListResult;
        listDonationItemsByGender?: DonationItemListResult;
        listDonationItemsBySize?: DonationItemListResult;
      }>({ query, variables: { ...variables, nextToken }, authMode }) as {
        errors?: Array<{ message: string }>;
        data?: {
          listDonationItemsByCategory?: DonationItemListResult;
          listDonationItemsByGender?: DonationItemListResult;
          listDonationItemsBySize?: DonationItemListResult;
        };
      };

      if (result.errors?.length) throw new Error(result.errors[0].message);
      const payload = result.data?.[resolverField as keyof typeof result.data] as DonationItemListResult | undefined;
      records.push(...normalizeItems(payload?.items));
      nextToken = payload?.nextToken;
    } while (nextToken);

    return records;
  };

  try {
    return await executeQuery(primaryAuthMode);
  } catch (primaryError) {
    if (primaryError instanceof Error && primaryError.message.includes('No federated jwt')) {
      return executeQuery(fallbackAuthMode);
    }
    throw primaryError;
  }
};

const DonationItemCard: React.FC<{
  top: number;
  item: DonationItemView;
  onClick: () => void;
}> = ({ top, item, onClick }) => (
  <div className={styles.card} style={{ top }} onClick={onClick}>
    <div className={styles.cardImage}>
      {item.imageUrl && <img src={item.imageUrl} alt={item.name} className={styles.cardImageContent} />}
    </div>
    <span className={styles.cardProvider}>{item.providerName}様ご提供</span>
    <span className={styles.cardName}>{item.name}</span>
    <span className={styles.cardSize}>サイズ: {item.size}</span>
    <span className={styles.cardDesc}>{item.description}</span>
  </div>
);

const DonationItemListScreen: React.FC = () => {
  const navigate = useNavigate();
  const [sourceItems, setSourceItems] = useState<DonationItemView[]>([]);
  const [items, setItems] = useState<DonationItemView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedGender, setSelectedGender] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [keyword, setKeyword] = useState('');
  const [isKeywordSearching, setIsKeywordSearching] = useState(false);
  const [keywordError, setKeywordError] = useState('');

  const buildItemViews = async (records: DonationItemEntity[]): Promise<DonationItemView[]> =>
    Promise.all(
      records.map(async (item) => {
        let imageUrl = '';
        try {
          const { url } = await getUrl({ path: item.imagePath });
          imageUrl = url.toString();
        } catch {
          imageUrl = '';
        }
        return {
          id: item.id,
          name: item.name,
          description: item.description,
          providerName: item.providerName || '提供団体',
          size: item.size || 'M',
          imageUrl,
        };
      }),
    );

  useEffect(() => {
    const loadItems = async () => {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const records = await listItemsWithAuthFallback();
        const sorted = [...records].sort((a, b) => {
          const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
          const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
          return bTime - aTime;
        });
        const itemViews = await buildItemViews(sorted);
        setSourceItems(itemViews);
        setItems(itemViews);
      } catch (error) {
        setErrorMessage(getReadableErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    };

    void loadItems();
  }, []);

  const handleSearch = async () => {
    setIsFilterOpen(false);
    setIsLoading(true);
    setErrorMessage('');
    setKeywordError('');
    setKeyword('');

    try {
      const records = await listFilteredItemsWithAuthFallback({
        gender: selectedGender,
        size: selectedSize,
        category: selectedCategory,
      });
      const sorted = [...records].sort((a, b) => {
        const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
        const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
        return bTime - aTime;
      });
      const itemViews = await buildItemViews(sorted);
      setSourceItems(itemViews);
      setItems(itemViews);
    } catch (error) {
      setErrorMessage(getReadableErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeywordSearch = async () => {
    setKeywordError('');

    if (!keyword.trim()) {
      setItems(sourceItems);
      return;
    }

    setIsKeywordSearching(true);

    try {
      const authMode = await resolveAuthMode();
      const result = await dataClient.mutations.searchByEmbedding(
        { query: keyword.trim(), topK: 20 },
        { authMode },
      );

      if (result.errors?.length) {
        const details = result.errors.map((e) => e.message).join(' / ');
        throw new Error(details);
      }

      if (!result.data) {
        setItems([]);
        return;
      }

      const hits = JSON.parse(result.data) as SearchHit[];

      if (hits.length === 0) {
        setKeywordError('ヒットする提供品が見つかりませんでした。');
        setItems([]);
        return;
      }

      const scoreMap = new Map(hits.map((h) => [h.id, h.score]));

      const matched = sourceItems
        .filter((item) => scoreMap.has(item.id))
        .sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0));

      setItems(matched);
    } catch (error) {
      let msg = 'キーワード検索に失敗しました。';
      if (error instanceof Error) {
        msg = error.message;
        if (error.cause) msg += ` (cause: ${String(error.cause)})`;
      }
      setKeywordError(msg);
    } finally {
      setIsKeywordSearching(false);
    }
  };

  return (
    <div className={styles.screen}>
      <Header />

      <div className={styles.contentBg} />

      <div className={styles.scrollArea}>
        {/* キーワード検索 */}
        <div className={styles.keywordSection}>
          <input
            type="text"
            className={styles.keywordInput}
            placeholder="キーワードで検索（例: 青いトップス）"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void handleKeywordSearch(); }}
          />
          <button
            type="button"
            className={styles.keywordButton}
            onClick={() => void handleKeywordSearch()}
            disabled={isKeywordSearching}
          >
            {isKeywordSearching ? '…' : '検索'}
          </button>
        </div>
        {keywordError && <p className={styles.errorText}>{keywordError}</p>}

        {/* 絞り込みフィルター */}
        <div className={styles.filterSection}>
          <button
            type="button"
            className={styles.filterToggleButton}
            onClick={() => setIsFilterOpen((current) => !current)}
          >
            絞り込み検索
          </button>

          {isFilterOpen && (
            <div className={styles.filterPanel}>
              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>性別</span>
                <div className={styles.filterOptions}>
                  {genderOptions.map((option) => (
                    <button
                      key={option.value || 'all-gender'}
                      type="button"
                      className={`${styles.filterOptionButton} ${selectedGender === option.value ? styles.filterOptionButtonActive : ''}`}
                      onClick={() => setSelectedGender(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>サイズ</span>
                <div className={styles.filterOptions}>
                  {sizeOptions.map((option) => (
                    <button
                      key={option.value || 'all-size'}
                      type="button"
                      className={`${styles.filterOptionButton} ${selectedSize === option.value ? styles.filterOptionButtonActive : ''}`}
                      onClick={() => setSelectedSize(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>カテゴリ</span>
                <div className={styles.filterOptions}>
                  {categoryOptions.map((option) => (
                    <button
                      key={option.value || 'all-category'}
                      type="button"
                      className={`${styles.filterOptionButton} ${selectedCategory === option.value ? styles.filterOptionButtonActive : ''}`}
                      onClick={() => setSelectedCategory(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className={styles.searchButton}
                onClick={() => void handleSearch()}
              >
                検索
              </button>
            </div>
          )}
        </div>

        {isLoading && <p className={styles.statusText}>読み込み中...</p>}
        {!isLoading && errorMessage && <p className={styles.errorText}>{errorMessage}</p>}
        {!isLoading && !errorMessage && items.length === 0 && (
          <p className={styles.statusText}>条件に一致する提供品はありません。</p>
        )}
        {!isLoading && !errorMessage && items.length > 0 && (
          <div
            className={styles.cardsContainer}
            style={{ height: Math.max(170, items.length * 185) }}
          >
            {items.map((item, index) => (
              <DonationItemCard
                key={item.id}
                top={index * 185}
                item={item}
                onClick={() => navigate(`/items/${item.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.footerPrevBtn}>
          <span className={styles.footerBtnText}>前へ</span>
        </div>
        <span className={styles.footerPageText}>1 / 1 ページ</span>
        <div className={styles.footerNextBtn}>
          <span className={styles.footerBtnText}>次へ</span>
        </div>
      </div>
    </div>
  );
};

export default DonationItemListScreen;
