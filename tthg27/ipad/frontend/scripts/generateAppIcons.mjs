#!/usr/bin/env node
/**
 * Raster DBLE chevron (dble.svg) for Add to Home Screen / Dock.
 * Run from frontend/: node scripts/generateAppIcons.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');
const svg = fs.readFileSync(path.join(publicDir, 'dble.svg'));
const bg = { r: 18, g: 18, b: 18, alpha: 1 };

async function appleTouchIcon() {
  return sharp(svg)
    .resize(120, 120, { fit: 'contain', background: bg })
    .extend({ top: 30, bottom: 30, left: 30, right: 30, background: bg })
    .png()
    .toBuffer();
}

async function favicon() {
  return sharp(svg).resize(32, 32, { fit: 'contain', background: bg }).png().toBuffer();
}

const touch = await appleTouchIcon();
const fav = await favicon();
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), touch);
fs.writeFileSync(path.join(publicDir, 'favicon.png'), fav);

const shellDir = path.join(__dirname, '..', '..', 'backend', 'energizer-shell');
const ww26Public = path.join(__dirname, '..', '..', '..', 'ww26', 'frontend', 'public');
for (const dir of [shellDir, ww26Public]) {
  if (!fs.existsSync(dir)) continue;
  fs.writeFileSync(path.join(dir, 'apple-touch-icon.png'), touch);
  fs.writeFileSync(path.join(dir, 'favicon.png'), fav);
}

console.log('Generated apple-touch-icon.png (180×180) and favicon.png');
