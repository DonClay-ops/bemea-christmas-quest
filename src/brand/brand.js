// BEMEA brand kit: logo variants (for light and dark surfaces) and the four arc colours.
// The source PNG has a transparent background. We crop it to its content and build a
// "reversed" version (black wordmark -> white, grey tagline -> light grey) for dark UI.
import logoUrl from '../assets/bemea-logo.png';

export const BRAND = {
  red: '#F24F22',
  green: '#80BA00',
  blue: '#00A4EE',
  yellow: '#FFB900',
  ink: '#000000',
  grey: '#808080',
  tagline: 'Empowering Tomorrow',
};
// Outer arc to inner arc, as in the logo
export const ARC_COLORS = [BRAND.red, BRAND.green, BRAND.blue, BRAND.yellow];

const CROP = { x: 46, y: 115, w: 408, h: 270 }; // content box of the 500x500 source, with a little padding

export const logo = { ready: false, light: null, dark: null, lightUrl: logoUrl, darkUrl: logoUrl, aspect: CROP.w / CROP.h };

export async function loadBrand() {
  try {
    const img = new Image(); img.src = logoUrl; await img.decode();
    const make = (reverse) => {
      const s = img.width / 500; // tolerate a higher-resolution logo file later
      const c = document.createElement('canvas'); c.width = CROP.w * 2; c.height = CROP.h * 2;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(img, CROP.x * s, CROP.y * s, CROP.w * s, CROP.h * s, 0, 0, c.width, c.height);
      if (reverse) {
        const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], gg = d[i + 1], b = d[i + 2];
          const sat = Math.max(r, gg, b) - Math.min(r, gg, b);
          if (sat < 40) { const v = r < 64 ? 255 : 205; d[i] = d[i + 1] = d[i + 2] = v; } // neutral pixels only: keep the colour arcs
        }
        g.putImageData(id, 0, 0);
      }
      return c;
    };
    logo.light = make(false); logo.dark = make(true);
    logo.lightUrl = logo.light.toDataURL('image/png'); logo.darkUrl = logo.dark.toDataURL('image/png');
    logo.ready = true;
  } catch (e) { console.warn('Logo could not be prepared; using the source file.', e); }
  // Put the logo into every <img data-logo="dark|light"> placeholder in the page
  document.querySelectorAll('img[data-logo]').forEach((el) => { el.src = el.dataset.logo === 'light' ? logo.lightUrl : logo.darkUrl; });
  const fav = document.querySelector('link[rel="icon"]'); if (fav) fav.href = logoUrl;
  return logo;
}
