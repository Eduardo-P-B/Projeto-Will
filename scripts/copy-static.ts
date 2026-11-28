import { cp, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';

const SOURCE_DIR = path.resolve(process.cwd(), 'src', 'renderer');
const TARGET_DIR = path.resolve(process.cwd(), 'dist', 'renderer');
const BOOTSTRAP_DIR = path.resolve(process.cwd(), 'node_modules', 'bootstrap', 'dist');

/**
 * Copia os arquivos estáticos do renderer (HTML, CSS, imagens) para `dist/renderer`.
 * Arquivos `.ts` são ignorados porque já passam pelo bundle do esbuild.
 * Copia também o Bootstrap 5 local para uso offline (sem CDN).
 */
async function copyStaticAssets(): Promise<void> {
  await mkdir(TARGET_DIR, { recursive: true });

  const entries = await readdir(SOURCE_DIR, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.endsWith('.ts')) {
      continue;
    }

    await cp(path.join(SOURCE_DIR, entry.name), path.join(TARGET_DIR, entry.name), {
      recursive: true,
      filter: (source) => !source.endsWith('.ts'),
    });
  }

  const vendorDir = path.join(TARGET_DIR, 'vendor', 'bootstrap');
  await mkdir(vendorDir, { recursive: true });
  await cp(path.join(BOOTSTRAP_DIR, 'css', 'bootstrap.min.css'), path.join(vendorDir, 'bootstrap.min.css'));
  await cp(
    path.join(BOOTSTRAP_DIR, 'js', 'bootstrap.bundle.min.js'),
    path.join(vendorDir, 'bootstrap.bundle.min.js'),
  );
}

copyStaticAssets().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[erro] Falha ao copiar os arquivos estáticos do renderer: ${message}`);
  process.exitCode = 1;
});
