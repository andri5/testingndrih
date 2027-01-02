import { PrismaClient } from '@prisma/client'
import { signAttachmentUrl } from '../utils/attachmentSignature.js'

const prismaClientSingleton = () => {
  const base = new PrismaClient()
  // Attachment URLs are stored unsigned; sign them on every read so browsers can
  // load them via <img src> without an Authorization header (24h expiry default).
  return base.$extends({
    result: {
      issueAttachment: {
        url: {
          needs: { url: true },
          compute(attachment) {
            return signAttachmentUrl(attachment.url)
          },
        },
      },
      scenarioAttachment: {
        url: {
          needs: { url: true },
          compute(attachment) {
            return signAttachmentUrl(attachment.url)
          },
        },
      },
      taskAttachment: {
        url: {
          needs: { url: true },
          compute(attachment) {
            return signAttachmentUrl(attachment.url)
          },
        },
      },
    },
  })
}

const prisma = prismaClientSingleton()

export { prisma }
