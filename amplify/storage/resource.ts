import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'donationItemStorage',
  access: (allow) => ({
    'public/donation-items/*': [
      allow.guest.to(['read', 'write']),
      allow.authenticated.to(['read', 'write']),
    ],
  }),
});
