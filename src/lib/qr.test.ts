import { describe, expect, it } from 'vitest';
import { byteCapacity, encodeQr, qrSvg } from './qr';
import { certificateHtml } from './certificates';
import { verificationUrl } from '../../api/_lib/certFormat';

describe('QR code encoder', () => {
  const url = verificationUrl('https://academy.example/', 'CPA-0A1B2C-3D4E5F-6G7H8J-9KMNPQ', 'ABCD-EFGH-JKMN-PQRS');
  it('picks the smallest version that fits and draws the three finder patterns', () => {
    const m = encodeQr(url);
    const size = m.length;
    expect((size - 17) % 4).toBe(0);
    expect(byteCapacity((size - 17) / 4)).toBeGreaterThanOrEqual(new TextEncoder().encode(url).length);
    for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
      expect(m[y][x] && m[y + 6][x + 6] && m[y + 3][x + 3] && !m[y + 1][x + 1]).toBe(true);
    }
    expect(m[size - 8][8]).toBe(true); // the fixed dark module
  });
  it('is deterministic and refuses text that is too long', () => {
    expect(encodeQr(url)).toEqual(encodeQr(url));
    expect(() => encodeQr('x'.repeat(400))).toThrow();
  });
  it('the printed certificate embeds the QR code and a link that carries the id and code', () => {
    const html = certificateHtml({ id: 'CPA-0A1B2C-3D4E5F-6G7H8J-9KMNPQ', studentName: '<b>Eve</b>', courseName: 'C++', issuedAt: null }, 'https://academy.example/', 'ABCD-EFGH-JKMN-PQRS');
    expect(html).toContain('<svg');
    expect(html).toContain('#/verify/CPA-0A1B2C-3D4E5F-6G7H8J-9KMNPQ?code=ABCD-EFGH-JKMN-PQRS');
    expect(html).not.toContain('<b>Eve</b>');
    expect(html.replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g, "")).not.toMatch(/hash|salt/i); // ignores the embedded logo image data
    expect(qrSvg(url)).toContain('viewBox');
  });
});
