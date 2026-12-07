import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { defineConfig } from 'vite';

// Versão exibida no rodapé da barra lateral: número do package.json, data do
// build e commit. Sem git (ex.: container de desenvolvimento) o commit fica "dev".
const { version } = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));

function commitAtual() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

const dataBuild = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export default defineConfig({
  base: '/SMPLS.-2.0/',
  define: {
    __APP_VERSAO__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commitAtual()),
    __APP_DATA_BUILD__: JSON.stringify(dataBuild),
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        login: resolve(__dirname, 'login.html'),
        contas: resolve(__dirname, 'contas.html'),
        fatura: resolve(__dirname, 'fatura.html'),
        parcelamentos: resolve(__dirname, 'parcelamentos.html'),
        renda: resolve(__dirname, 'renda.html'),
        perfil: resolve(__dirname, 'perfil.html'),
        importarContas: resolve(__dirname, 'importar-contas.html'),
        planejamento: resolve(__dirname, 'planejamento.html'),
      },
    },
  },
});
