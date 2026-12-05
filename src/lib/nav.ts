export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Store', href: '/store' },
  { label: 'Prompts', href: '/prompts' },
  { label: 'APKs', href: '/apks' },
  { label: 'Games', href: '/games' },
  { label: 'Tools', href: '/tools' },
  { label: 'Resources', href: '/resources' },
  { label: 'Blog', href: '/blog' },
  { label: 'Gallery', href: '/gallery' },
];

export const COMPANY_LINKS: NavLink[] = [
  { label: 'About Us', href: '/about' },
  { label: 'Contact Us', href: '/contact' },
];

export const LEGAL_LINKS: NavLink[] = [
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Refund & Cancellation', href: '/refund-policy' },
  { label: 'Delivery Policy', href: '/delivery-policy' },
];

export const EXPLORE_LINKS: NavLink[] = [
  { label: 'Digital Store', href: '/store' },
  { label: 'Prompts', href: '/prompts' },
  { label: 'Image Prompts', href: '/images' },
  { label: 'Video Prompts', href: '/videos' },
  { label: 'APKs', href: '/apks' },
  { label: 'Games', href: '/games' },
  { label: 'Tools', href: '/tools' },
  { label: 'Resources', href: '/resources' },
  { label: 'Blog', href: '/blog' },
  { label: 'Gallery', href: '/gallery' },
];

export const PUBLIC_INFORMATION_LINKS: NavLink[] = [
  ...COMPANY_LINKS,
  ...LEGAL_LINKS,
];

// Only verified profiles belong here. Unknown social URLs must not be shown
// as clickable '#' placeholders in a customer-facing footer.
export const SOCIALS = [
  { label: 'Instagram', href: 'https://instagram.com/agam.nexgen.ai', icon: 'instagram' },
] as const;
