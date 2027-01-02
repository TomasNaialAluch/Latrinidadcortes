// Arma las apps: junta las pantallas de cada una y las deja donde las toma Android.
// Uso: npm run armar                     → las tres, sin generar los archivos para instalar
//      npm run apk                       → además, los .apk firmados (APPS_FIRMA dice dónde está la llave)
//      npm run apk -- clientes           → una sola
// PUBLIC_PRUEBA=emulador las arma contra la base de prueba. Esas no se firman con la llave verdadera.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ACA = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(ACA, '..');
const NOMBRES = { gerentes: 'Trinidad Gerentes', operarios: 'Trinidad Operarios', clientes: 'La Trinidad' };
const pedidas = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const mal = pedidas.find((x) => !NOMBRES[x]);
if (mal) { console.error(`No existe la app "${mal}". Son: ${Object.keys(NOMBRES).join(', ')}.`); process.exit(1); }
const apps = pedidas.length ? pedidas : Object.keys(NOMBRES);
const conApk = process.argv.includes('--apk');

// Con node directo, sin pasar por npx: anda igual en Windows.
const correr = (programa, args, cwd, env = {}) => execFileSync(process.execPath, [programa, ...args], { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
const vite = (args, env) => correr(join(ACA, 'node_modules/vite/bin/vite.js'), args, ACA, env);

/** La app de clientes lleva solo lo que usa "Mi cuenta": se sigue de archivo en archivo, desde la pantalla. */
const armarClientes = (www) => {
  const pagina = join(ACA, 'www/pagina');
  correr(join(RAIZ, 'node_modules/astro/bin/astro.mjs'), ['build', '--outDir', pagina], RAIZ, { PUBLIC_APP: 'clientes', ASTRO_TELEMETRY_DISABLED: '1' });
  rmSync(www, { recursive: true, force: true });
  mkdirSync(join(www, '_astro'), { recursive: true });
  let html = readFileSync(join(pagina, 'cuenta/index.html'), 'utf8');
  const todos = readdirSync(join(pagina, '_astro'));
  const vistos = new Set();
  const seguir = (texto) => todos.filter((n) => !vistos.has(n) && texto.includes(n)).forEach((n) => {
    vistos.add(n);
    cpSync(join(pagina, '_astro', n), join(www, '_astro', n));
    if (/\.(js|css)$/.test(n)) seguir(readFileSync(join(pagina, '_astro', n), 'utf8'));
  });
  seguir(html);
  ['logo-equipo.png', 'logo-mail.png', 'logo-comprobante.png'].forEach((n) => cpSync(join(pagina, n), join(www, n)));
  const letras = join(ACA, 'node_modules/@fontsource-variable/archivo');
  mkdirSync(join(www, 'letras'));
  cpSync(join(letras, 'files/archivo-latin-wght-normal.woff2'), join(www, 'letras/archivo.woff2'));
  vite(['build', '--config', 'vite.clientes.js']);
  html = html.replace('</head>', `<style>@font-face{font-family:Archivo;font-weight:100 900;src:url(/letras/archivo.woff2) format('woff2')}</style><script type="module" src="/celular.js"></script></head>`);
  writeFileSync(join(www, 'index.html'), html);
  rmSync(pagina, { recursive: true, force: true });
};

for (const app of apps) {
  console.log(`\n— ${NOMBRES[app]}`);
  const www = join(ACA, 'www', app);
  if (app === 'clientes') armarClientes(www); else vite(['build'], { APP: app });
  const destino = join(ACA, 'android/app/src', app, 'assets');
  rmSync(destino, { recursive: true, force: true });
  mkdirSync(destino, { recursive: true });
  cpSync(www, join(destino, 'public'), { recursive: true });
  writeFileSync(join(destino, 'capacitor.config.json'), JSON.stringify({
    appId: `ar.com.frigorificolatrinidad.${app}`, appName: NOMBRES[app], webDir: 'www', backgroundColor: '#0F2336', plugins: { SystemBars: { style: 'DARK' } },
  }, null, 2));
  writeFileSync(join(destino, 'capacitor.plugins.json'), JSON.stringify([{ pkg: '@capacitor/app', classpath: 'com.capacitorjs.plugins.app.AppPlugin' }]));
}

if (conApk) {
  const prueba = !!process.env.PUBLIC_PRUEBA;
  if (!prueba && !existsSync(process.env.APPS_FIRMA || '')) { console.error('\nFalta la llave: APPS_FIRMA=/ruta/keystore.properties npm run apk'); process.exit(1); }
  const tipo = prueba ? 'Debug' : 'Release';
  const tareas = apps.map((a) => `assemble${a[0].toUpperCase()}${a.slice(1)}${tipo}`);
  const android = join(ACA, 'android');
  const windows = process.platform === 'win32';
  execFileSync(windows ? 'gradlew.bat' : './gradlew', tareas, { cwd: android, stdio: 'inherit', shell: windows });
  const { version } = JSON.parse(readFileSync(join(ACA, 'package.json'), 'utf8'));
  mkdirSync(join(ACA, 'salida'), { recursive: true });
  for (const a of apps) {
    const sale = join(ACA, 'salida', `trinidad-${a}-${version}${prueba ? '-prueba' : ''}.apk`);
    cpSync(join(android, `app/build/outputs/apk/${a}/${tipo.toLowerCase()}/app-${a}-${tipo.toLowerCase()}.apk`), sale);
    console.log(`Listo: salida/${basename(sale)}`);
  }
}
