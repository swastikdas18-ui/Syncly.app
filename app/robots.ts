import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/login', '/register', '/privacy', '/terms', '/contact'],
      disallow: ['/api/', '/channels/', '/feed', '/members', '/notifications', '/settings', '/profile'],
    },
    sitemap: 'https://syncly-app.vercel.app/sitemap.xml',
  };
}
