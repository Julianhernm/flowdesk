import { FileValidationService } from '../../../src/domain/service/FileValidationService'
import { ValidationError } from '../../../src/shared/errors/AppError'

describe('FileValidationService', () => {
  const validator = new FileValidationService()

  it('accepts a valid file (PDF within size limit)', () => {
    expect(() =>
      validator.validate('document.pdf', 'application/pdf', 5 * 1024 * 1024)
    ).not.toThrow()
  })

  it('accepts a valid jpeg image', () => {
    expect(() =>
      validator.validate('photo.jpg', 'image/jpeg', 1024)
    ).not.toThrow()
  })

  it('rejects a non-allowed file type (.exe)', () => {
    expect(() =>
      validator.validate('virus.exe', 'application/x-msdownload', 1024)
    ).toThrow(ValidationError)
  })

  it('rejects a file that exceeds the maximum size (10MB)', () => {
    const tooLarge = 11 * 1024 * 1024
    expect(() =>
      validator.validate('big.pdf', 'application/pdf', tooLarge)
    ).toThrow(ValidationError)
  })

  it('rejects an empty filename', () => {
    expect(() =>
      validator.validate('', 'application/pdf', 1024)
    ).toThrow(ValidationError)
  })

  it('rejects a filename with only whitespace', () => {
    expect(() =>
      validator.validate('   ', 'application/pdf', 1024)
    ).toThrow(ValidationError)
  })

  it('accepts a file exactly at the size limit (10MB)', () => {
    const exactLimit = 10 * 1024 * 1024
    expect(() =>
      validator.validate('exact.pdf', 'application/pdf', exactLimit)
    ).not.toThrow()
  })
})
