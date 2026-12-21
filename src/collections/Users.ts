import type { CollectionConfig } from 'payload'

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    create: () => true,
  },
  admin: {
    useAsTitle: 'email',
  },
  auth: true,
  custom: {
    totp: {
      disableAccessWrapper: { create: true },
    },
  },
  fields: [
    // Email added by default
    // Add more fields as needed
  ],
}
