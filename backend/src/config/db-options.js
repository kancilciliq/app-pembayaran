const TRUSTED_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', 'db']);

/**
 * MySQL 8+/9 memakai caching_sha2_password. Pada koneksi tanpa TLS, mysql2
 * perlu mengambil RSA public key server. Pengambilan otomatis hanya diizinkan
 * untuk host tepercaya (localhost atau service Docker `db`). Untuk host lain,
 * pakai TLS atau set DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true secara sadar.
 */
export function withTrustedAuth(options = {}) {
  const host = String(options.host || '127.0.0.1').toLowerCase();
  const override = process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL;

  return {
    ...options,
    allowPublicKeyRetrieval:
      override === 'true' || (override !== 'false' && TRUSTED_HOSTS.has(host)),
  };
}
