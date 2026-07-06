import { IStorageService, UploadResult } from "@application/shared/IStorageService"
import { minioClient } from "./setupMinio"
import { config } from "@shared/config"
import { v4 as uuidv4 } from "uuid"

export class MinIOAdapter implements IStorageService {
    private readonly bucket = config.MINIO_BUCKET

    async upload(
        buffer: Buffer,
        originalFilename: string,
        mimeType: string,
        folder: string
    ): Promise<UploadResult> {
        const ext = originalFilename.split('.').pop() ?? 'bin'
        const uniqueName = `${uuidv4()}.${ext}`
        const storageKey = `${folder}/${uniqueName}`

        await minioClient.putObject(
            this.bucket,
            storageKey,
            buffer,
            buffer.length,
            {
                "Content-Type": mimeType
            }
        )
        const stat = await minioClient.statObject(this.bucket, storageKey)
        console.log('stored metadata ', stat.metaData)
        return {
            storageKey,
            filename: originalFilename,
            mimeType,
            sizeBytes: buffer.length
        }
    }

    async getPresigneUrl(
        storageKey: string,
        expiresInSeconds = 3600
    ): Promise<string> {
        return minioClient.presignedGetObject(
            this.bucket,
            storageKey,
            expiresInSeconds
        )
    }

    async delete(storageKey: string): Promise<void> {
        await minioClient.removeObject(this.bucket, storageKey)
    }
}