import { MetadataRoute } from 'next';

// Public marketing pages may be read for search and live AI answers.
// Training crawlers stay blocked. App, account, and API routes stay closed.
// Sign-in is the real protection. robots.txt is only a request to crawlers.
// Cloudflare still decides whether a crawler can reach the site at all.

const privatePaths = [
  '/auth/',
  '/dashboard',
  '/settings/',
  '/cpd/',
  '/pdp/',
  '/profile/',
  '/api/',
  '/admin',
  '/capture-learning',
  '/blog/admin',
  '/s/',
  '/t/',
  '/m/',
  '/psq/',
  '/msf/',
  '/tf/',
  '/qia/',
];

const answerCrawlers = [
  'Googlebot',
  'Bingbot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
];

const trainingCrawlers = [
  'GPTBot',
  'ClaudeBot',
  'anthropic-ai',
  'Claude-Web',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Bytespider',
  'Amazonbot',
  'meta-externalagent',
  'Google-CloudVertexBot',
  'cohere-ai',
  'MistralAI-Training',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/settings/contact', '/trust'],
        disallow: privatePaths,
      },
      {
        userAgent: answerCrawlers,
        allow: ['/', '/settings/contact', '/trust'],
        disallow: privatePaths,
      },
      {
        userAgent: trainingCrawlers,
        disallow: '/',
      },
    ],
    sitemap: 'https://umbil.co.uk/sitemap.xml',
  };
}
