export type StoreAccent = 'violet' | 'cyan' | 'pink' | 'gold';

export type StorePreviewImage = {
  url: string;
  alt?: string;
  title?: string;
};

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
  coverIsExternal?: boolean;
  previewImages?: StorePreviewImage[];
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
      'Turn scattered ideas into a focused creative pipeline. Creator Command Center gives you planning rituals, checklists and reusable workflows to move from blank page to published work with less friction.',
    category: 'Creator systems',
    format: 'PDF + templates',
    deliveryLabel: '6 delivery items',
    pricePaise: 149900,
    accent: 'violet',
    featured: true,
    includes: [
      'The weekly creator operating system',
      'Idea-to-publish workflow map',
      '30 weekly planning questions',
      'Content quality control checklist',
    ],
    deliveryItems: ['Creator OS guide.pdf', 'Weekly review worksheet', 'Planning question bank', 'Launch checklist'],
    tags: ['systems', 'productivity', 'creator'],
  },
  {
    id: 'product-research-workflow-pack',
    slug: 'research-workflow-pack',
    title: 'Research Workflow Pack',
    eyebrow: 'Guide + templates',
    shortDescription: 'Reusable templates for research, writing and ideation.',
    description:
      'Build a reliable research routine with modular templates designed for clarity and consistent output.',
    category: 'Workflows',
    format: 'PDF + templates',
    deliveryLabel: '4 delivery items',
    pricePaise: 79900,
    accent: 'cyan',
    includes: ['40 reusable templates', 'Troubleshooting guide', 'Fill-in-the-blank variables', 'Quick-start examples'],
    deliveryItems: ['Research workflow guide.pdf', '40 templates.txt', 'Troubleshooting checklist', 'Example library'],
    tags: ['research', 'templates', 'writing'],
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
    description: 'Three focused digital resources for turning better ideas into finished work.',
    blocks: [
      {
        id: 'block-hero',
        type: 'hero',
        eyebrow: 'A curated NexZen Studio collection',
        title: 'Build the launch system your next idea deserves.',
        description:
          'Pick the exact layer you need today — clarity, creative assets or a repeatable content engine. Every product stays independently purchasable.',
        accent: 'violet',
      },
      {
        id: 'block-intro',
        type: 'rich_text',
        title: 'Less noise. More finished work.',
        body: 'The Launch Library is a focused set of digital resources for creators who want momentum without adding another complicated platform to their stack.',
      },
      {
        id: 'block-products',
        type: 'product_grid',
        title: 'Choose a product',
        description: 'Each product has its own price, delivery and access path.',
        productSlugs: ['creator-command-center', 'research-workflow-pack', 'neon-launch-assets'],
      },
      {
        id: 'block-benefits',
        type: 'benefits',
        title: 'Designed for forward motion',
        items: ['Instant access to organised digital materials', 'Clear, practical frameworks instead of filler', 'Use one product or combine several'],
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
