import { getPublicApiUrl } from './env';

describe('getPublicApiUrl', () => {
  const original = process.env.NEXT_PUBLIC_API_URL;

  afterEach(() => {
    process.env.NEXT_PUBLIC_API_URL = original;
  });

  it('mengembalikan nilai env yang diisi', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.example.com/api';
    expect(getPublicApiUrl()).toBe('https://api.example.com/api');
  });

  it('melempar error kalau NEXT_PUBLIC_API_URL kosong', () => {
    process.env.NEXT_PUBLIC_API_URL = '   ';
    expect(() => getPublicApiUrl()).toThrow('NEXT_PUBLIC_API_URL wajib diisi');
  });
});
