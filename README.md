# Associação Theotokos — Portal Institucional Dinâmico & Painel Administrativo

Portal completo de fé, formação, história, liturgia, comunidades e loja da **Associação Theotokos**, totalmente dinâmico e gerenciável via Painel Administrativo (`/admin`), seguindo a mesma arquitetura do projeto `padre-kelmon`.

## Tecnologias
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + React Router + TanStack Query + Sonner
- **Backend de Produção (Hostinger Compartilhada):** PHP 8.1+ (PDO REST API em `/api`) + MySQL 8
- **Backend Local de Desenvolvimento:** Plugin Vite (`server/vite-local-api.ts`) com persistência em `.local-data/local-db.json`
- **Controle de Acesso (RBAC):**
  - `admin` (**Administrador Geral**): Acesso completo ao site, menus, páginas, clero, comunidades, loja, usuários e auditoria.
  - `editor` (**Editor de Conteúdo**): Gerencia menus, páginas, identidade/home, liturgia/calendário, clero, comunidades, publicações, FAQ, glossário e solicitações.
  - `lojista` (**Gestor da Loja**): Gerencia produtos, categorias e configurações da loja.

## Como Rodar Localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:5173`. O Vite sobe automaticamente a API local já populada com todos os menus, páginas, clero, comunidades, sacramentos, liturgia, FAQ, glossário e produtos.

### Credenciais Locais de Teste (`/admin/login`)
- **Administrador Geral:** `admin@theotokos.com.br` / `Theotokos@2026`
- **Editor de Conteúdo:** `editor@theotokos.com.br` / `Editor@2026`
- **Gestor da Loja:** `loja@theotokos.com.br` / `Loja@2026`

## Como Publicar na Hostinger

1. Gere o SQL inicial (caso altere os dados seed) e o pacote de produção:
   ```bash
   npm run seed:sql
   npm run build
   ```
2. Envie o conteúdo da pasta `dist/` para o `public_html` da Hostinger (ou use `npm run deploy:hostinger` para publicar na branch `hostinger`).
3. Crie um banco de dados **MySQL** no hPanel da Hostinger.
4. Acesse `https://seudominio.com.br/api/setup.php`, informe os dados do MySQL e escolha seu e-mail e senha de Administrador Geral.
   - O instalador cria automaticamente todas as tabelas (`schema.sql`), popula todo o conteúdo inicial (`seed.sql`), grava `api/config.php` e bloqueia o instalador com `api/setup.lock`.
