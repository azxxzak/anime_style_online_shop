import type { CollectionConfig } from 'payload'

import { publicRead } from '../access'

export const Media: CollectionConfig = {
  slug: 'media',
  access: publicRead,
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
  ],
  upload: {
    // Локалд shop/media, Docker-т MEDIA_DIR (байнгын volume). S3_BUCKET тохируулсан бол энийг ашиглахгүй
    staticDir: process.env.MEDIA_DIR || 'media',
  },
}
