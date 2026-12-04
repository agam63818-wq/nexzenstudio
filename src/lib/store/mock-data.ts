export type StoreAccent = 'violet' | 'cyan' | 'pink' | 'gold';

export interface MockProduct {
  id: string;
  slug: string;
  title: string;
  eyebrow: string;
  shortDescription: string;
  description: string;
  category: string;
  format: string;
  deliveryLabel: string;
  pricePaise: number;
  compareAtPaise?: number;
  accent: StoreAccent;
  badge?: string;
  featured?: boolean;
  includes: string[];
  deliveryItems: string[];
  tags: string[];
  coverUrl?: string;
  bundleComponents?: Array<{ slug: string; title: string }>;

}

export type MockSalesPageBlock =
  | {
      id: string;
      type: 'hero';
      eyebrow: string;
      title: string;
      description: string;
      accent: StoreAccent;
    }
  | {
      id: string;
      type: 'rich_text';
      title: string;
      body: string;
    }
  | {
      id: string;
      type: 'product_grid';
      title: string;
      description: string;
      productSlugs: string[];
    }
  | {
      id: string;
      type: 'benefits';
      title: string;
      items: string[];
    }
  | {
      id: string;
      type: 'faq';
      title: string;
      items: { question: string; answer: string }[];
    }
  | {
      id: string;
      type: 'cta';
      title: string;
      description: string;
      label: string;
    };

export interface MockSalesPage {
  slug: string;
  title: string;
  description: string;
  blocks: MockSalesPageBlock[];
}

export const MOCK_PRODUCTS: MockProduct[] = [
  {
    id: 'product-creator-command-center',
    slug: 'creator-command-center',
    title: 'Creator Command Center',
    eyebrow: 'Systems kit',
    shortDescription: 'A calm, repeatable operating system for shipping better creative work every week.',
    description:
      'Turn scattered ideas into a focused creative pipeline. Creator Command Center gives you the prompts, planning rituals and reusable workflows to move from blank page to published work with less friction.',
    category: 'Creator systems',
    format: 'PDF + templates',
    deliveryLabel: '6 delivery items',
    pricePaise: 149900,
    compareAtPaise: 249900,
    accent: 'violet',
    badge: 'Bestseller',
    featured: true,
    includes: [
      'The weekly creator operating system',
      'Idea-to-publish workflow map',
      '30 high-signal planning prompts',
      'Content quality control checklist',
    ],
    deliveryItems: ['Creator OS guide.pdf', 'Weekly review worksheet', 'Prompt vault', 'Launch checklist'],
    tags: ['systems', 'productivity', 'creator'],
  },
  {
    id: 'product-prompt-architecture-pack',
    slug: 'prompt-architecture-pack',
    title: 'Prompt Architecture Pack',
    eyebrow: 'AI prompt library',
    shortDescription: 'Reusable prompt structures for research, writing, ideation and high-quality execution.',
    description:
      'Stop collecting random prompts. Build a reliable prompt stack with modular patterns designed for context, clarity and consistent output across your favourite AI tools.',
    category: 'AI workflows',
    format: 'Prompt pack + guide',
    deliveryLabel: '4 delivery items',
    pricePaise: 79900,
    compareAtPaise: 129900,
    accent: 'cyan',
    badge: 'New drop',
    includes: ['40 reusable prompt frameworks', 'Prompt debugging guide', 'Tool-agnostic variables', 'Quick-start examples'],
    deliveryItems: ['Prompt architecture guide.pdf', '40 prompt templates.txt', 'Debugging checklist', 'Example library'],
    tags: ['AI', 'prompts', 'writing'],
  },
  {
    id: 'product-neon-launch-assets',
    slug: 'neon-launch-assets',
    title: 'Neon Launch Assets',
    eyebrow: 'Visual toolkit',
    shortDescription: 'A sharp visual starter kit for launches, thumbnails and creator announcements.',
    description:
      'Bring consistency to the moment you share your work. This compact asset pack gives you adaptable visual direction for launch days, social posts and product announcements.',
    category: 'Visual assets',
    format: 'ZIP + references',
    deliveryLabel: '5 delivery items',
    pricePaise: 119900,
    compareAtPaise: 199900,
    accent: 'pink',
    includes: ['Launch cover templates', 'Thumbnail direction board', 'Color and type pairings', 'Export-ready checklist'],
    deliveryItems: ['Launch assets.zip', 'Thumbnail references', 'Color tokens.txt', 'Usage notes'],
    tags: ['design', 'launch', 'visuals'],
  },
  {
    id: 'product-short-form-story-engine',
    slug: 'short-form-story-engine',
    title: 'Short-form Story Engine',
    eyebrow: 'Content playbook',
    shortDescription: 'A practical playbook for turning one idea into a week of scroll-stopping short-form content.',
    description:
      'Find the story inside the idea. Use the narrative patterns, opening hooks and repurposing workflow to build a short-form publishing rhythm that still sounds like you.',
    category: 'Content strategy',
    format: 'Guide + swipe file',
    deliveryLabel: '3 delivery items',
    pricePaise: 99900,
    compareAtPaise: 159900,
    accent: 'gold',
    includes: ['25 opening hook patterns', 'Story arc swipe file', 'Repurposing matrix', 'Publishing rhythm worksheet'],
    deliveryItems: ['Story engine guide.pdf', 'Hook swipe file', 'Repurposing matrix'],
    tags: ['content', 'storytelling', 'video'],
  },
];

export const MOCK_SALES_PAGES: MockSalesPage[] = [
  {
    slug: 'creator-launch-library',
    title: 'The Creator Launch Library',
    description: 'Three focused tools for turning better ideas into work people can find, trust and remember.',
    blocks: [
      {
        id: 'block-hero',
        type: 'hero',
        eyebrow: 'A curated NexZen collection',
        title: 'Build the launch system your next idea deserves.',
        description:
          'Pick the exact layer you need today — clarity, creative assets or a repeatable content engine. Every product stays independently purchasable.',
        accent: 'violet',
      },
      {
        id: 'block-intro',
        type: 'rich_text',
        title: 'Less noise. More finished work.',
        body: 'The Launch Library is a focused set of digital tools for creators who want momentum without adding another complicated platform to their stack.',
      },
      {
        id: 'block-products',
        type: 'product_grid',
        title: 'Choose your next unlock',
        description: 'Each product has its own price, delivery and access path.',
        productSlugs: ['creator-command-center', 'prompt-architecture-pack', 'neon-launch-assets'],
      },
      {
        id: 'block-benefits',
        type: 'benefits',
        title: 'Designed for forward motion',
        items: ['Instant access to organised digital materials', 'Clear, practical frameworks instead of filler', 'Use one product or build your own toolkit'],
      },
      {
        id: 'block-faq',
        type: 'faq',
        title: 'Questions before you choose?',
        items: [
          { question: 'Can I buy only one product?', answer: 'Yes. Every product has an independent access path and price.' },
          { question: 'What format will I receive?', answer: 'The format and delivery items are clearly shown on each product card and detail page.' },
          { question: 'Is this a subscription?', answer: 'No. These are one-time digital products in this Phase 1 preview.' },
        ],
      },
      {
        id: 'block-cta',
        type: 'cta',
        title: 'Your next finished project starts with one clear step.',
        description: 'Explore the collection and choose the tool that matches the work in front of you.',
        label: 'Browse the store',
      },
    ],
  },
];

export function formatINR(pricePaise: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(pricePaise / 100);
}

export function getMockProduct(slug: string) {
  return MOCK_PRODUCTS.find((product) => product.slug === slug) ?? null;
}

export function getMockSalesPage(slug: string) {
  return MOCK_SALES_PAGES.find((page) => page.slug === slug) ?? null;
}
