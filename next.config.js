/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,

  // Optimize icon/chart library imports — avoids bundling unused exports
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts', '@radix-ui/react-icons'],
    turbo: {
      resolveAlias: {
        canvas: './empty-module.js',
      },
    },
  },

  images: {
    formats: ['image/avif', 'image/webp'],
  },

  // @react-pdf/renderer uses 'canvas' internally; stub it out for the server
  // bundle so SSR doesn't try to resolve a native binary that doesn't exist.
  webpack: (config, { isServer, webpack }) => {
    if (isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        canvas: false,
      };
    }

    // ── pptxgenjs client-side compatibility ──────────────────────────────────
    // pptxgenjs imports Node built-ins via the "node:" URI scheme (e.g.
    // `import fs from "node:fs"`). Webpack 5 rejects the "node:" scheme
    // before resolve.alias can kick in, so we use NormalModuleReplacementPlugin
    // to strip the prefix first, then stub the bare module names via fallback.
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(/^node:/, (resource) => {
        resource.request = resource.request.replace(/^node:/, '');
      })
    );

    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs:     false,
        path:   false,
        os:     false,
        stream: false,
        crypto: false,
        buffer: false,
        zlib:   false,
        util:   false,
        events: false,
      };
    }

    return config;
  },

  // Proxy /api/* and /storage/* through Next.js → Laravel backend.
  // Browser calls same-origin, Next.js server forwards to Laravel.
  // This eliminates ALL browser CORS preflight requests and ensures
  // uploaded files (avatars, etc.) are served correctly via the same origin.
  async rewrites() {
    const backendPort = process.env.BACKEND_PORT || '7000';
    const backendBase = (
      process.env.BACKEND_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      `http://127.0.0.1:${backendPort}`
    )
      .replace(/\/+$/, '')
      .replace(/\/api$/, '');

    return [
      {
        source: '/api/:path*',
        destination: `${backendBase}/api/:path*`,
      },
      {
        source: '/storage/:path*',
        destination: `${backendBase}/storage-file/:path*`,
      },
    ];
  },

  redirects: async () => {
    return [
      {
        source: '/admin/org',
        destination: '/admin/users',
        permanent: false,
      },
      {
        source: '/work/board',
        destination: '/work/contracts',
        permanent: false,
      },
      {
        source: '/work/reviews',
        destination: '/work/contracts',
        permanent: false,
      },
      {
        source: '/work/projects',
        destination: '/work/contracts',
        permanent: false,
      },
    ];
  },

  headers: async () => {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Origin-Agent-Cluster',
            value: '?0',
          },
        ],
      },
    ];
  },
}

module.exports = nextConfig
