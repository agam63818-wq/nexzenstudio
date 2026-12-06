export interface NavLink {
  label: string;
  href: string;
}

/**
 * The customer-facing navigation is intentionally small: NexZen Studio is a
 * digital-products storefront, not a directory of unrelated content.
 */
export const NAV_LINKS: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Store', href: '/store' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export const COMPANY_LINKS: NavLink[] = [
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export const LEGAL_LINKS: NavLink[] = [
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Refund & Cancellation', href: '/refund-policy' },
  { label: 'Delivery Policy', href: '/delivery-policy' },
];

/** Store-only footer discovery links. Legacy CMS routes are not advertised. */
export const EXPLORE_LINKS: NavLink[] = [
  { label: 'Digital Store', href: '/store' },
];

export const PUBLIC_INFORMATION_LINKS: NavLink[] = [
  ...COMPANY_LINKS,
  ...LEGAL_LINKS,
];

// Only a verified profile belongs here. Unknown social URLs must not be shown
// as clickable placeholders in a customer-facing footer.
export const SOCIALS = [
  { label: 'Instagram', href: 'https://instagram.com/agam.nexgen.ai', icon: 'instagram' },
] as const;
