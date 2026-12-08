export interface NavLink {
  label: string;
  href: string;
}

/** Primary public navigation: header and mobile menu. */
export const NAV_LINKS: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Store', href: '/store' },
  { label: 'My library', href: '/my-purchases' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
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

export const SHOP_LINKS: NavLink[] = [{ label: 'Digital Store', href: '/store' }];

export const PUBLIC_INFORMATION_LINKS: NavLink[] = [...COMPANY_LINKS, ...LEGAL_LINKS];

/**
 * Sections that used to be public and are now retired. They are answered with
 * HTTP 410 Gone by src/proxy.ts. Database rows behind them are NOT touched.
 * `/images` and `/videos` match the exact path only because /images/* also
 * serves static files from public/images.
 */
export const RETIRED_PATH_PREFIXES = ['/prompts', '/apks', '/games', '/tools', '/resources', '/blog', '/gallery'] as const;
export const RETIRED_EXACT_PATHS = ['/images', '/videos', '/rss.xml'] as const;

export function isRetiredPath(pathname: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if ((RETIRED_EXACT_PATHS as readonly string[]).includes(path)) return true;
  return RETIRED_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
