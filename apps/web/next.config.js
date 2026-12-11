//@ts-check
const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained server bundle: small image and low memory use on Railway.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),
  poweredByHeader: false,
  async redirects() {
    const byBrowserLanguage = (/** @type {string} */ lang) => ({
      source: '/',
      has: [{ type: /** @type {const} */ ('header'), key: 'accept-language', value: `${lang}.*` }],
      destination: `/${lang}`,
      permanent: false,
    });
    return [
      // Every language lives at its own URL (/lv, /ru, /en). The bare domain
      // sends visitors to their browser language, Latvian by default.
      byBrowserLanguage('ru'),
      byBrowserLanguage('en'),
      { source: '/', destination: '/lv', permanent: false },
      { source: '/orders', destination: '/lv/orders', permanent: false },
    ];
  },
};

module.exports = nextConfig;
