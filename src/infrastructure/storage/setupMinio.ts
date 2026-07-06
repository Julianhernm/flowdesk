import * as Minio from "minio";
import { config } from "@shared/config";
import { logger } from "@shared/logger"

export const minioClient = new Minio.Client({
    endPoint: config.MINIO_ENDPOINT,
    port: config.MINIO_PORT,
    useSSL: false,
    accessKey: config.MINIO_ACCESS_KEY,
    secretKey: config.MINIO_SECRET_KEY
})

export async function setupMinioBucket(): Promise<void> {
    const bucketName = config.MINIO_BUCKET

    const exists = await minioClient.bucketExists(bucketName)

    if (!exists) {
        await minioClient.makeBucket(bucketName)
        logger.info({ message: 'Bucket created', bucket: bucketName })
    } else {
        logger.info({ message: 'MInIO bucket ready', bucket: bucketName })
    }
}