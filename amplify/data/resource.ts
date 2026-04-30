import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { indexEmbedding } from '../functions/index-embedding/resource';
import { searchEmbedding } from '../functions/search-embedding/resource';
import { getUploadUrl } from '../functions/get-upload-url/resource';

const schema = a.schema({
  DonationItem: a
    .model({
      name: a.string().required(),
      description: a.string().required(),
      imagePath: a.string().required(),
      providerName: a.string(),
      size: a.enum(['S', 'M', 'L', 'XL']),
      gender: a.enum(['MENS', 'LADIES', 'UNISEX']),
      category: a.enum(['OUTER', 'TOPS', 'BOTTOMS', 'INNER', 'OTHERS']),
    })
    .secondaryIndexes((index) => [
      index('gender').name('donationItemsByGender').queryField('listDonationItemsByGender'),
      index('size').name('donationItemsBySize').queryField('listDonationItemsBySize'),
      index('category').name('donationItemsByCategory').queryField('listDonationItemsByCategory'),
    ])
    .authorization((allow) => [allow.guest(), allow.authenticated()]),

  DonationRequest: a
    .model({
      itemId: a.id().required(),
      message: a.string().required(),
    })
    .authorization((allow) => [allow.guest(), allow.authenticated()]),

  ProviderReview: a
    .model({
      providerName: a.string().required(),
      comment: a.string().required(),
    })
    .authorization((allow) => [allow.guest(), allow.authenticated()]),

  // 提供品登録時: Voyage AI でベクトル化 → S3 Vectors にインデックス
  indexEmbedding: a
    .mutation()
    .arguments({
      itemId: a.string().required(),
      imagePath: a.string().required(),
      text: a.string().required(),
      imageUrl: a.string(),
    })
    .returns(a.boolean())
    .handler(a.handler.function(indexEmbedding))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),

  // キーワード検索時: Voyage AI でベクトル化 → S3 Vectors で類似検索 → JSON 返却
  searchByEmbedding: a
    .mutation()
    .arguments({
      query: a.string().required(),
      topK: a.integer(),
    })
    .returns(a.string())
    .handler(a.handler.function(searchEmbedding))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),

  // 提供品登録時: S3 プリサインド POST URL を発行（Content-Type・サイズ条件を S3 が強制検証）
  getUploadUrl: a
    .mutation()
    .arguments({
      fileName: a.string().required(),
      contentType: a.string().required(),
    })
    .returns(a.string()) // JSON: { url, fields, key }
    .handler(a.handler.function(getUploadUrl))
    .authorization((allow) => [allow.guest(), allow.authenticated()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'identityPool',
  },
});
