/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Preview environments proxy the dev server through an e2b.app host.
  allowedDevOrigins: ['*.e2b.app'],
  async headers() {
    return [
      {
        // O SW tem de ser revalidado sempre — caso contrário a atualização demora.
        source: '/sw.js',
        headers: [
          { key: 'Service-Worker-Allowed', value: '/' },
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
      {
        source: '/sw-classifier.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
      {
        source: '/offline.html',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, must-revalidate' },
        ],
      },
    ];
  },
};

export default nextConfig;
