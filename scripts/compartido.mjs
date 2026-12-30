// Trae la última versión de lo que se comparte con Mi Reparto (repo Reparto, rama principal) y la deja fija en package.json.
// Uso: npm run compartido            → la rama principal
//      npm run compartido -- <rama>  → otra rama o un commit entero, para probar
// Se baja con git y con el ingreso a GitHub de esta compu: anda igual si Reparto es privado.
import { execFileSync } from 'node:child_process';

const REPO = 'https://github.com/TomasNaialAluch/Reparto.git';
const pedido = process.argv[2] || 'master';
let commit = /^[0-9a-f]{40}$/.test(pedido) ? pedido : '';
if (!commit) {
  const salida = execFileSync('git', ['ls-remote', REPO, `refs/heads/${pedido}`], { encoding: 'utf8' });
  commit = salida.split(/\s/)[0];
}
if (!commit) { console.error(`No encontré la rama ${pedido} en Reparto.`); process.exit(1); }

// En Windows npm es un .cmd y solo arranca con shell; el commit ya está revisado (solo letras y números).
execFileSync('npm', ['install', `mireparto-react@git+${REPO}#${commit}`], { stdio: 'inherit', shell: process.platform === 'win32' });
console.log(`Listo: lo compartido quedó en ${commit.slice(0, 7)}. Probá con npm test y npm run build antes de subirlo.`);
