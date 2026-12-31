// Hero video hattı: kaynak videodan kesintisiz döngülü parçalar üretir.
// Her parça H.264 MP4 + VP9 WebM, 1080p ve 720p; ilk karesinden poster (AVIF/WebP/JPG).
// Kullanım: npm run assets:videos
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, existsSync } from 'node:fs';
import ffmpeg from 'ffmpeg-static';
import sharp from 'sharp';

const SRC = 'assets/videos/16689837_2546_1440_50fps.mp4';
const OUT = 'public/media/video';
mkdirSync(OUT, { recursive: true });

// start: kaynakta saniye, len: döngü uzunluğu, xf: crossfade, grade: ffmpeg renk filtresi
const CLIPS = [
  { id: 'hero-1', start: 0.0, len: 5, xf: 1, grade: 'eq=saturation=1.08:contrast=1.03' },
  { id: 'hero-2', start: 5.0, len: 5, xf: 1, grade: 'eq=saturation=1.12:contrast=1.04,colorbalance=bs=.04:bm=.03' },
  { id: 'hero-3', start: 9.6, len: 5, xf: 1,
    grade: 'eq=brightness=-0.07:saturation=1.2:gamma=0.92:contrast=1.06,colorbalance=rs=.18:gs=.03:bs=-.16:rm=.14:gm=-.02:bm=-.14:rh=.10:bh=-.12,vignette=PI/4.5' },
];
const SIZES = [ { tag: '1080', h: 1080, crf: 29, vp9: 43 }, { tag: '720', h: 720, crf: 29, vp9: 43 } ];

const run = (args) => execFileSync(ffmpeg, ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
const mb = (f) => (statSync(f).size / 1048576).toFixed(2) + ' MB';

for (const c of CLIPS) {
  // [s+xf, s+xf+len] parçasının son xf saniyesi [s, s+xf] ile karışır → son kare = ilk kare.
  const total = c.len + c.xf;
  for (const s of SIZES) {
    const fc =
      `[0:v]trim=0:${total},setpts=PTS-STARTPTS,fps=25,scale=-2:${s.h}:flags=lanczos,${c.grade},format=yuv420p,split[a][b];` +
      `[a]trim=${c.xf}:${total},setpts=PTS-STARTPTS[main];` +
      `[b]trim=0:${c.xf},setpts=PTS-STARTPTS[head];` +
      `[main][head]xfade=transition=fade:duration=${c.xf}:offset=${c.len - c.xf},format=yuv420p[v]`;
    const base = `${OUT}/${c.id}-${s.tag}`;
    run(['-ss', String(c.start), '-t', String(total + 0.2), '-i', SRC, '-filter_complex', fc, '-map', '[v]', '-an',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(s.crf), '-movflags', '+faststart', base + '.mp4']);
    run(['-ss', String(c.start), '-t', String(total + 0.2), '-i', SRC, '-filter_complex', fc, '-map', '[v]', '-an',
      '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(s.vp9), '-row-mt', '1', '-deadline', 'good', '-cpu-used', '3', base + '.webm']);
    console.log(base, 'mp4', mb(base + '.mp4'), 'webm', mb(base + '.webm'));
  }
  // Poster: döngünün ilk karesi (= kaynakta start+xf)
  const png = `${OUT}/${c.id}-poster.png`;
  run(['-ss', String(c.start + c.xf), '-i', SRC, '-frames:v', '1', '-vf', `scale=-2:1080:flags=lanczos,${c.grade}`, png]);
  for (const w of [828, 1920]) {
    const img = sharp(png).resize({ width: w });
    await img.clone().avif({ quality: 50 }).toFile(`${OUT}/${c.id}-poster-${w}.avif`);
    await img.clone().webp({ quality: 72 }).toFile(`${OUT}/${c.id}-poster-${w}.webp`);
  }
  await sharp(png).resize({ width: 1280 }).jpeg({ quality: 78, mozjpeg: true }).toFile(`${OUT}/${c.id}-poster.jpg`);
  (await import('node:fs')).unlinkSync(png);
}
// Tur kartı için durağan kare
run(['-ss', '13', '-i', SRC, '-frames:v', '1', 'assets/photos/video-frame-13s.png']);
console.log('done');
