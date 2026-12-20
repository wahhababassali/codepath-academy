import { describe, expect, it } from 'vitest';
import { isProfilePictureFile, prepareProfilePicture } from './profilePicture';

describe('profile picture validation', () => {
  it('accepts only non-empty JPEG, PNG, and WebP files within the source-size limit', () => {
    expect(isProfilePictureFile({ type: 'image/jpeg', size: 1 })).toBe(true);
    expect(isProfilePictureFile({ type: 'image/png', size: 1 })).toBe(true);
    expect(isProfilePictureFile({ type: 'image/webp', size: 1 })).toBe(true);
    expect(isProfilePictureFile({ type: 'image/gif', size: 1 })).toBe(false);
    expect(isProfilePictureFile({ type: 'image/jpeg', size: 0 })).toBe(false);
    expect(isProfilePictureFile({ type: 'image/jpeg', size: 12 * 1024 * 1024 + 1 })).toBe(false);
  });

  it('rejects unsupported images before attempting browser compression', async () => {
    await expect(prepareProfilePicture({ type: 'image/gif', size: 1 } as File))
      .rejects.toThrow('Choose a JPEG, PNG, or WebP image smaller than 12 MB.');
  });
});
