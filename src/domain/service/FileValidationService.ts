import { ValidationError } from "@shared/errors/AppError";

const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/pdf",
    "text/plain",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
])

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10MB

export class FileValidationService {
    validate(filename: string, mimeType: string, sizeBytes: number): void {
        if (!ALLOWED_MIME_TYPES.has(mimeType)) {
            throw new ValidationError(
                `File type '${mimeType}' is not allowed. Allowed types: ${Array.from(ALLOWED_MIME_TYPES).join(', ')}`
            )
        }

        if (sizeBytes > MAX_FILE_SIZE_BYTES) {
            throw new ValidationError(
                `File size exceeds the limit. Maximum size: ${(MAX_FILE_SIZE_BYTES / 1024 / 1024).toFixed(2)}MB`
            )
        }

        if (!filename || filename.trim().length === 0) {
            throw new ValidationError('Filename cannot be empty.')
        }
    }
}