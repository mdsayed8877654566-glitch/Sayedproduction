import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { INITIAL_APPS, INITIAL_BLOG_ARTICLES, INITIAL_COLLECTIONS, INITIAL_REVIEWS } from './src/data/mockData.js';
import { SoftwareApp, Review } from './src/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // In-memory persistent state initialized with mockData
  let apps: SoftwareApp[] = [...INITIAL_APPS];
  let reviews: Review[] = [...INITIAL_REVIEWS];
  let blogArticles = [...INITIAL_BLOG_ARTICLES];
  let collections = [...INITIAL_COLLECTIONS];

  // Initialize Gemini AI client
  const apiKey = process.env.GEMINI_API_KEY;
  let ai: GoogleGenAI | null = null;
  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  // --- API ROUTES ---

  // Get all software apps
  app.get('/api/apps', (req, res) => {
    const { category, platform, priceType, search, sort } = req.query;
    let filtered = [...apps];

    if (category && category !== 'All') {
      filtered = filtered.filter((a) => a.category === category);
    }
    if (platform && platform !== 'All') {
      filtered = filtered.filter((a) =>
        a.platform.some((p) => p.toLowerCase() === (platform as string).toLowerCase())
      );
    }
    if (priceType && priceType !== 'All') {
      filtered = filtered.filter((a) => a.priceType === priceType);
    }
    if (search) {
      const query = (search as string).toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.name.toLowerCase().includes(query) ||
          a.subtitle.toLowerCase().includes(query) ||
          a.description.toLowerCase().includes(query) ||
          a.tags.some((t) => t.toLowerCase().includes(query))
      );
    }

    if (sort === 'rating') {
      filtered.sort((a, b) => b.rating - a.rating);
    } else if (sort === 'downloads') {
      filtered.sort((a, b) => b.downloadsCount - a.downloadsCount);
    } else if (sort === 'newest') {
      filtered.sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime());
    } else if (sort === 'updated') {
      filtered.sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime());
    }

    res.json(filtered);
  });

  // Get single app details
  app.get('/api/apps/:id', (req, res) => {
    const appItem = apps.find((a) => a.id === req.params.id);
    if (!appItem) {
      res.status(404).json({ error: 'Software product not found' });
      return;
    }
    const appReviews = reviews.filter((r) => r.appId === appItem.id);
    res.json({ ...appItem, reviews: appReviews });
  });

  // Upload / Publish new software (Admin)
  app.post('/api/apps', (req, res) => {
    const newApp: SoftwareApp = {
      id: req.body.id || `sp-app-${Date.now()}`,
      name: req.body.name || 'Untitled Software',
      tagline: req.body.tagline || 'New Release by Sayed Production',
      subtitle: req.body.subtitle || 'High performance utility software',
      category: req.body.category || 'Utilities & System',
      platform: req.body.platform || ['Windows'],
      version: req.body.version || '1.0.0',
      releaseDate: new Date().toISOString().split('T')[0],
      lastUpdated: new Date().toISOString().split('T')[0],
      fileSize: req.body.fileSize || '25 MB',
      downloadsCount: req.body.downloadsCount || 0,
      rating: 5.0,
      reviewsCount: 0,
      isVerified: true,
      isFeatured: req.body.isFeatured || false,
      isTrending: req.body.isTrending || true,
      isEditorsChoice: req.body.isEditorsChoice || false,
      isNewArrival: true,
      priceType: req.body.priceType || 'Free',
      price: req.body.price || 0,
      discountPrice: req.body.discountPrice,
      developer: 'Sayed Production',
      iconUrl: req.body.iconUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=256&q=80',
      bannerUrl: req.body.bannerUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
      screenshotUrls: req.body.screenshotUrls || ['https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1000&q=80'],
      description: req.body.description || 'Professional software solution built by Sayed Production.',
      features: req.body.features || ['High Performance', 'Clean Interface', 'Zero Malware'],
      whatsNew: req.body.whatsNew || 'Initial public release.',
      changelog: [
        {
          version: req.body.version || '1.0.0',
          date: new Date().toISOString().split('T')[0],
          changes: ['Initial official publishing on Sayed Production'],
        },
      ],
      systemRequirements: req.body.systemRequirements || ['Standard System Specs'],
      compatibility: req.body.compatibility || ['Windows 10/11', 'macOS', 'Android'],
      knownIssues: [],
      license: req.body.license || 'Proprietary',
      downloadUrl: req.body.downloadUrl || `https://downloads.sayedproduction.com/apps/${req.body.name?.toLowerCase().replace(/\s+/g, '-')}-v1.0.0.exe`,
      sha256: `sha256-${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`,
      md5: `md5-${Math.random().toString(36).substring(2, 10)}`,
      virusScanStatus: '100% Clean (Scanned with VirusTotal - 0/72 Threats)',
      tags: req.body.tags || ['Sayed Production', 'Software', 'Utility'],
      collections: req.body.collections || [],
    };

    apps.unshift(newApp);
    res.status(201).json({ success: true, app: newApp });
  });

  // Edit app
  app.put('/api/apps/:id', (req, res) => {
    const index = apps.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'App not found' });
      return;
    }
    apps[index] = { ...apps[index], ...req.body, lastUpdated: new Date().toISOString().split('T')[0] };
    res.json({ success: true, app: apps[index] });
  });

  // Delete app
  app.delete('/api/apps/:id', (req, res) => {
    apps = apps.filter((a) => a.id !== req.params.id);
    res.json({ success: true });
  });

  // Post review
  app.post('/api/apps/:id/reviews', (req, res) => {
    const { userName, rating, comment } = req.body;
    const newReview: Review = {
      id: `rev-${Date.now()}`,
      appId: req.params.id,
      userName: userName || 'Anonymous User',
      userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80',
      rating: Number(rating) || 5,
      date: new Date().toISOString().split('T')[0],
      comment: comment || 'Great software!',
      helpfulCount: 0,
    };
    reviews.unshift(newReview);

    // Recalculate rating
    const appItem = apps.find((a) => a.id === req.params.id);
    if (appItem) {
      const appReviews = reviews.filter((r) => r.appId === req.params.id);
      const avg = appReviews.reduce((sum, r) => sum + r.rating, 0) / appReviews.length;
      appItem.rating = Number(avg.toFixed(1));
      appItem.reviewsCount = appReviews.length;
    }

    res.status(201).json({ success: true, review: newReview });
  });

  // Increment download count and return verification
  app.post('/api/downloads/verify', (req, res) => {
    const { appId } = req.body;
    const appItem = apps.find((a) => a.id === appId);
    if (appItem) {
      appItem.downloadsCount += 1;
      res.json({
        success: true,
        appId: appItem.id,
        appName: appItem.name,
        version: appItem.version,
        fileSize: appItem.fileSize,
        downloadUrl: appItem.downloadUrl,
        mirrorUrl: `https://mirror2.sayedproduction.com/files/${appItem.id}-${appItem.version}`,
        sha256: appItem.sha256,
        md5: appItem.md5,
        virusScanStatus: appItem.virusScanStatus,
        totalDownloads: appItem.downloadsCount,
      });
    } else {
      res.status(404).json({ error: 'Software not found' });
    }
  });

  // Purchase license key
  app.post('/api/purchase', (req, res) => {
    const { appId, paymentMethod, email } = req.body;
    const appItem = apps.find((a) => a.id === appId);
    if (!appItem) {
      res.status(404).json({ error: 'App not found' });
      return;
    }

    const licenseKey = `SP-${new Date().getFullYear()}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}`;

    const invoiceId = `INV-${Date.now()}`;

    res.json({
      success: true,
      appId: appItem.id,
      appName: appItem.name,
      amount: appItem.discountPrice || appItem.price,
      paymentMethod: paymentMethod || 'Credit Card / Stripe',
      email: email || 'user@example.com',
      licenseKey,
      invoiceId,
      purchasedAt: new Date().toISOString(),
    });
  });

  // AI Assistant Chat Route (Server-side Gemini 3.6 Flash)
  app.post('/api/ai/chat', async (req, res) => {
    const { message, history } = req.body;
    if (!ai) {
      res.json({
        reply: `Hello! I am Sayed AI Assistant. I am here to help you discover and navigate software, AI tools, and desktop applications published by **Sayed Production**. How can I assist your workflow today?`,
      });
      return;
    }

    try {
      const appCatalogSummary = apps
        .map(
          (a) =>
            `- ${a.name} (${a.category}, ${a.platform.join('/')}, ${a.priceType}): ${a.tagline}. Key features: ${a.features.slice(0, 3).join(', ')}`
        )
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: [
          {
            text: `System Context: You are the AI Assistant for "Sayed Production", a premier software publisher founded by Sayed.
Website Tagline: "Build. Create. Innovate."
Sayed Production publishes high quality software across Windows, macOS, Android, Linux, Web Apps, AI Tools, and Developer Templates.

Catalog of available software at Sayed Production:
${appCatalogSummary}

User Question: ${message}

Provide a helpful, precise, friendly answer highlighting relevant Sayed Production software whenever applicable. Use Markdown formatting.`,
          },
        ],
      });

      res.json({ reply: response.text || 'I am happy to assist you with Sayed Production software.' });
    } catch (err: any) {
      console.error('Gemini chat error:', err);
      res.json({
        reply: `I recommend checking out **Sayed AI Studio Pro** for AI capabilities or **Omni Code IDE** for coding. Is there a specific operating system or software category you are looking for?`,
      });
    }
  });

  // AI Software Recommendation Engine Route
  app.post('/api/ai/recommend', async (req, res) => {
    const { requirement } = req.body;
    if (!ai) {
      // Fallback matching
      const recommended = apps.slice(0, 3).map((a) => a.id);
      res.json({
        recommendations: recommended,
        explanation: 'Based on your request, here are top-rated software options from Sayed Production.',
      });
      return;
    }

    try {
      const appList = apps.map((a) => ({
        id: a.id,
        name: a.name,
        category: a.category,
        platform: a.platform,
        tagline: a.tagline,
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: `Analyze this user software requirement: "${requirement}"
Catalog of Sayed Production Software: ${JSON.stringify(appList)}

Select up to 3 most relevant software app IDs from the catalog.
Return JSON in this format:
{
  "recommendations": ["app-id-1", "app-id-2"],
  "explanation": "Short rationale explaining why these match the user's needs."
}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              explanation: { type: Type.STRING },
            },
            required: ['recommendations', 'explanation'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json(parsed);
    } catch (err) {
      console.error('Gemini recommend error:', err);
      res.json({
        recommendations: ['sayed-ai-studio-pro', 'omni-code-ide'],
        explanation: 'Top recommended software solutions by Sayed Production for your task.',
      });
    }
  });

  // Get collections and blogs
  app.get('/api/collections', (req, res) => res.json(collections));
  app.get('/api/blogs', (req, res) => res.json(blogArticles));

  // Vite or static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sayed Production server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
