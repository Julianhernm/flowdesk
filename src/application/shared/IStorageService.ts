export interface UploadResult {
    storageKey: string
    filename: string
    mimeType: string
    sizeBytes: number
}

export interface IStorageService {
    upload(
        buffer: Buffer,
        originalFilename: string,
        mimeType: string,
        folder: string,
    ): Promise<UploadResult>

    getPresigneUrl(storageKey: string, expiresInSeconds?: number): Promise<string>

    delete(storageKey: string): Promise<void>
}