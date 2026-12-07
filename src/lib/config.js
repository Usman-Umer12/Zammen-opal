// Central place for business details. Values come from .env (see .env.example).
export const SITE = {
  name: 'Zameen Opal',
  partner: 'Glory Stays',
  url: (import.meta.env.VITE_SITE_URL || 'https://www.glorystays.com').replace(/\/$/, ''),
  whatsapp: (import.meta.env.VITE_WHATSAPP_NUMBER || '923282626261').replace(/\D/g, ''),
  phone: import.meta.env.VITE_CONTACT_PHONE || '+923282626261',
  address: 'Zameen Opal, Raiwind Road, Land Breeze Housing Society, Lahore',
  currency: 'PKR',
}

export const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/stays', label: 'Apartments' },
  { to: '/locations', label: 'Locations' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]