import React, { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { generateClient } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import { dataClient } from '../lib/dataClient';
import Header from '../components/Header';
import { useNavigate } from 'react-router-dom';
import styles from './css/DonationItemRegisterScreen.module.css';

const MAX_IMAGE_SIZE_MB = 10;

// Lambda の magic bytes 定義（index-embedding/handler.ts）と同一の定義
const IMAGE_SIGNATURES: Array<{ mimeType: string; magic: number[]; extraCheck?: (arr: Uint8Array) => boolean }> = [
  { mimeType: 'image/jpeg', magic: [0xFF, 0xD8, 0xFF] },
  { mimeType: 'image/png',  magic: [0x89, 0x50, 0x4E, 0x47] },
  { mimeType: 'image/gif',  magic: [0x47, 0x49, 0x46, 0x38] },
  {
    mimeType: 'image/webp',
    magic: [0x52, 0x49, 0x46, 0x46],
    extraCheck: (arr) => String.fromCharCode(...arr.slice(8, 12)) === 'WEBP',
  },
];

async function detectImageMimeType(file: File): Promise<string | null> {
  const buf = await file.slice(0, 12).arrayBuffer();
  const arr = new Uint8Array(buf);
  for (const sig of IMAGE_SIGNATURES) {
    if (!sig.magic.every((byte, i) => arr[i] === byte)) continue;
    if (sig.extraCheck && !sig.extraCheck(arr)) continue;
    return sig.mimeType;
  }
  return null;
}

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    const maybeError = error as { errors?: Array<{ message?: string }>; message?: string };
    if (Array.isArray(maybeError.errors) && maybeError.errors[0]?.message) {
      return maybeError.errors[0].message;
    }
    if (maybeError.message) {
      return maybeError.message;
    }
  }

  return '登録に失敗しました。';
};

const client = generateClient();

const createDonationItemMutation = /* GraphQL */ `
  mutation CreateDonationItem($input: CreateDonationItemInput!) {
    createDonationItem(input: $input) {
      id
    }
  }
`;

const createItemWithAuthFallback = async (input: {
  name: string;
  description: string;
  imagePath: string;
  providerName: string;
  size: string;
  gender: string;
  category: string;
}): Promise<string> => {
  const session = await fetchAuthSession();
  const primaryAuthMode = session.tokens?.idToken ? 'userPool' : 'iam';
  const fallbackAuthMode = primaryAuthMode === 'userPool' ? 'iam' : 'userPool';

  const executeCreate = async (authMode: 'userPool' | 'iam'): Promise<string> => {
    const mutationResult = await client.graphql({
      query: createDonationItemMutation,
      authMode,
      variables: { input },
    }) as {
      errors?: Array<{ message: string }>;
      data?: { createDonationItem?: { id: string } };
    };

    if (mutationResult.errors && mutationResult.errors.length > 0) {
      throw new Error(mutationResult.errors[0].message);
    }

    const id = mutationResult.data?.createDonationItem?.id;
    if (!id) throw new Error('提供品IDの取得に失敗しました。');
    return id;
  };

  try {
    return await executeCreate(primaryAuthMode);
  } catch (primaryError) {
    if (primaryError instanceof Error && primaryError.message.includes('No federated jwt')) {
      return executeCreate(fallbackAuthMode);
    }
    throw primaryError;
  }
};

const DonationItemRegisterScreen: React.FC = () => {
  const navigate = useNavigate();
  const [itemName, setItemName] = useState('');
  const [description, setDescription] = useState('');
  const [size, setSize] = useState('M');
  const [gender, setGender] = useState('UNISEX');
  const [category, setCategory] = useState('OTHERS');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [detectedMimeType, setDetectedMimeType] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl('');
      return;
    }

    const objectUrl = URL.createObjectURL(selectedImage);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedImage]);

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;

    if (file) {
      if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
        setErrorMessage(`画像は${MAX_IMAGE_SIZE_MB}MB以下にしてください。`);
        event.target.value = '';
        setDetectedMimeType('');
        return;
      }
      const mimeType = await detectImageMimeType(file);
      if (!mimeType) {
        setErrorMessage('対応している画像形式は JPEG, PNG, WebP, GIF のみです。');
        event.target.value = '';
        setDetectedMimeType('');
        return;
      }
      setErrorMessage('');
      setDetectedMimeType(mimeType);
    } else {
      setDetectedMimeType('');
    }

    setSelectedImage(file);
  };

  const handleRegister = async () => {
    if (!itemName.trim() || !description.trim() || !selectedImage) {
      setErrorMessage('画像・名称・説明文を入力してください。');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const session = await fetchAuthSession();
      const authMode = session.tokens?.idToken ? 'userPool' : 'iam';

      // S3 プリサインド POST URL を取得（Lambda がキー生成・Content-Type・サイズ条件を付与）
      const uploadUrlResult = await dataClient.mutations.getUploadUrl(
        { fileName: selectedImage.name, contentType: detectedMimeType },
        { authMode },
      );
      if (uploadUrlResult.errors?.length || !uploadUrlResult.data) {
        throw new Error('アップロードURLの取得に失敗しました。');
      }
      const { url, fields, key: imagePath } = JSON.parse(uploadUrlResult.data) as {
        url: string;
        fields: Record<string, string>;
        key: string;
      };

      // presigned POST でアップロード（Content-Type・サイズを S3 が強制検証）
      const formData = new FormData();
      Object.entries(fields).forEach(([k, v]) => formData.append(k, v));
      formData.append('file', selectedImage); // file フィールドは最後（S3 の要件）

      const uploadResponse = await fetch(url, { method: 'POST', body: formData });
      if (!uploadResponse.ok) {
        throw new Error(`画像のアップロードに失敗しました (${uploadResponse.status})`);
      }

      const itemId = await createItemWithAuthFallback({
        name: itemName.trim(),
        description: description.trim(),
        imagePath,
        providerName: '〇〇〇〇会',
        size,
        gender,
        category,
      });

      // S3 Vectors へのベクトルインデックス登録
      try {
        const { url: imageUrl } = await getUrl({ path: imagePath });
        const text = `${itemName.trim()} ${description.trim()} サイズ:${size} ${gender} ${category}`;
        const result = await dataClient.mutations.indexEmbedding(
          { itemId, imagePath, text, imageUrl: imageUrl.toString() },
          { authMode },
        );
        if (result.data === false) {
          setErrorMessage('対応していない画像形式またはファイルサイズ超過のため登録できませんでした。');
          return;
        }
      } catch {
        // インデックス登録失敗はサイレントに処理（登録自体は完了済み）
      }

      setItemName('');
      setDescription('');
      setSize('M');
      setGender('UNISEX');
      setCategory('OTHERS');
      setSelectedImage(null);
      navigate('/items/register/complete');
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.screen}>
      <Header />

      {/* ご提供品画像エリア（大） */}
      <div className={styles.imageArea}>
        <input
          id="donation-image"
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          className={styles.hiddenFileInput}
          onChange={handleImageChange}
        />
        <label htmlFor="donation-image" className={styles.uploadCircle}>
          {previewUrl
            ? <img src={previewUrl} alt="選択した提供品画像" className={styles.previewImage} />
            : <span className={styles.uploadIcon}>＋</span>}
        </label>
      </div>

      {/* 名称 ラベル */}
      <span className={styles.nameLabel}>名称</span>
      {/* 名称 インプット */}
      <input
        value={itemName}
        onChange={(event) => setItemName(event.target.value)}
        className={styles.nameInput}
      />

      {/* 説明文 ラベル */}
      <span className={styles.descLabel}>説明文</span>
      {/* 説明文 インプット */}
      <textarea
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        className={styles.descInput}
      />

      {/* サイズ ラベル */}
      <span className={styles.sizeLabel}>サイズ</span>
      {/* サイズ ラジオボタン */}
      <div className={styles.sizeOptions}>
        {['S', 'M', 'L', 'XL'].map((sizeOption) => (
          <label key={sizeOption} className={styles.radioLabel}>
            <input
              type="radio"
              name="size"
              value={sizeOption}
              checked={size === sizeOption}
              onChange={(e) => setSize(e.target.value)}
              className={styles.radioInput}
            />
            <span className={styles.radioText}>{sizeOption}</span>
          </label>
        ))}
      </div>

      {/* 性別 ラベル */}
      <span className={styles.genderLabel}>性別</span>
      {/* 性別 ラジオボタン */}
      <div className={styles.genderOptions}>
        {[
          { label: 'メンズ', value: 'MENS' },
          { label: 'レディース', value: 'LADIES' },
          { label: 'ユニセックス', value: 'UNISEX' },
        ].map((option) => (
          <label key={option.value} className={styles.radioLabel}>
            <input
              type="radio"
              name="gender"
              value={option.value}
              checked={gender === option.value}
              onChange={(e) => setGender(e.target.value)}
              className={styles.radioInput}
            />
            <span className={styles.radioText}>{option.label}</span>
          </label>
        ))}
      </div>

      {/* カテゴリー ラベル */}
      <span className={styles.categoryLabel}>カテゴリー</span>
      {/* カテゴリー ラジオボタン */}
      <div className={styles.categoryOptions}>
        {[
          { label: 'アウター', value: 'OUTER' },
          { label: 'トップス', value: 'TOPS' },
          { label: 'ボトムス', value: 'BOTTOMS' },
          { label: 'インナー', value: 'INNER' },
          { label: 'その他', value: 'OTHERS' },
        ].map((option) => (
          <label key={option.value} className={styles.radioLabel}>
            <input
              type="radio"
              name="category"
              value={option.value}
              checked={category === option.value}
              onChange={(e) => setCategory(e.target.value)}
              className={styles.radioInput}
            />
            <span className={styles.radioText}>{option.label}</span>
          </label>
        ))}
      </div>

      {errorMessage && <p className={styles.errorText}>{errorMessage}</p>}

      {/* フッター */}
      <div className={styles.footer}>
        {/* 登録 ボタン */}
        <button
          className={styles.registerBtn}
          onClick={handleRegister}
          disabled={isSubmitting}
          type="button"
        >
          <span className={styles.registerBtnText}>{isSubmitting ? '登録中' : '登録'}</span>
        </button>
      </div>
    </div>
  );
};

export default DonationItemRegisterScreen;
