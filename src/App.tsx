import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AdminLayout } from "./components/admin/AdminLayout";
import { Layout } from "./components/Layout";
import { REDIRECTS } from "./data/redirects";
import { AdminCatalogPage } from "./pages/admin/AdminCatalogPage";
import { AdminClergyCommunitiesPage } from "./pages/admin/AdminClergyCommunitiesPage";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminFaqGlossaryPage } from "./pages/admin/AdminFaqGlossaryPage";
import { AdminLiturgicalPage } from "./pages/admin/AdminLiturgicalPage";
import { AdminLoginPage } from "./pages/admin/AdminLoginPage";
import { AdminMenusPage } from "./pages/admin/AdminMenusPage";
import { AdminPagesPage } from "./pages/admin/AdminPagesPage";
import { AdminRequestsPage } from "./pages/admin/AdminRequestsPage";
import { AdminSiteHomePage } from "./pages/admin/AdminSiteHomePage";
import { AdminStorePage } from "./pages/admin/AdminStorePage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { Arcebispos } from "./pages/Arcebispos";
import { ArticlePage } from "./pages/ArticlePage";
import { Calendario } from "./pages/Calendario";
import { Biblioteca, Eventos, Formacao, Noticias, Videos } from "./pages/CatalogPages";
import { Catequese } from "./pages/Catequese";
import { ClergyProfile } from "./pages/ClergyProfile";
import { CommunityPage } from "./pages/CommunityPage";
import { Comunidades } from "./pages/Comunidades";
import { Enciclopedia } from "./pages/Enciclopedia";
import { Faq } from "./pages/Faq";
import { Glossario } from "./pages/Glossario";
import { Hierarquia } from "./pages/Hierarquia";
import { Home } from "./pages/Home";
import { IgrejaHub, OrtodoxiaHub } from "./pages/Hubs";
import { Contato, Doacoes, PoliticaPrivacidade, TermosUso } from "./pages/InstitutionalPages";
import { Liturgia } from "./pages/Liturgia";
import { Loja } from "./pages/Loja";
import { Missoes } from "./pages/Missoes";
import { OrtodoxiaIntro } from "./pages/OrtodoxiaIntro";
import { Paroquias } from "./pages/Paroquias";
import { PedidoOracao } from "./pages/PedidoOracao";
import { Pesquisa } from "./pages/Pesquisa";
import { Sacramentos } from "./pages/Sacramentos";

function ClergyRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/igreja/hierarquia/${slug || ""}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Painel Administrativo */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="menus" element={<AdminMenusPage />} />
          <Route path="paginas" element={<AdminPagesPage />} />
          <Route path="identidade-home" element={<AdminSiteHomePage />} />
          <Route path="liturgia-calendario" element={<AdminLiturgicalPage />} />
          <Route path="clero-comunidades" element={<AdminClergyCommunitiesPage />} />
          <Route path="publicacoes" element={<AdminCatalogPage />} />
          <Route path="faq-glossario" element={<AdminFaqGlossaryPage />} />
          <Route path="loja" element={<AdminStorePage />} />
          <Route path="solicitacoes" element={<AdminRequestsPage />} />
          <Route path="usuarios" element={<AdminUsersPage />} />
        </Route>

        {/* Portal Público Dinâmico */}
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/loja" element={<Loja />} />
          <Route path="/igreja" element={<IgrejaHub />} />
          <Route path="/arcebispos" element={<Arcebispos />} />
          <Route path="/igreja/arcebispos" element={<Navigate to="/arcebispos" replace />} />
          <Route path="/igreja/quem-somos" element={<Navigate to="/quem-somos" replace />} />
          <Route path="/paroquias" element={<Paroquias />} />
          <Route path="/sacramentos" element={<Sacramentos />} />
          <Route path="/clero" element={<Hierarquia />} />
          <Route path="/liturgia" element={<Liturgia />} />
          <Route path="/catequese" element={<Catequese />} />
          <Route path="/missoes" element={<Missoes />} />
          <Route path="/ortodoxia" element={<OrtodoxiaHub />} />
          <Route path="/ortodoxia/o-que-e-a-ortodoxia" element={<OrtodoxiaIntro />} />
          <Route path="/comunidades" element={<Comunidades />} />
          <Route path="/comunidades/:slug" element={<CommunityPage />} />
          <Route path="/calendario" element={<Calendario />} />
          <Route path="/formacao" element={<Formacao />} />
          <Route path="/noticias" element={<Noticias />} />
          <Route path="/biblioteca" element={<Biblioteca />} />
          <Route path="/videos" element={<Videos />} />
          <Route path="/eventos" element={<Eventos />} />
          <Route path="/doacoes" element={<Doacoes />} />
          <Route path="/contato" element={<Contato />} />
          <Route path="/politica-de-privacidade" element={<PoliticaPrivacidade />} />
          <Route path="/termos-de-uso" element={<TermosUso />} />
          <Route path="/enciclopedia" element={<Enciclopedia />} />
          <Route path="/perguntas-frequentes" element={<Faq />} />
          <Route path="/glossario" element={<Glossario />} />
          <Route path="/igreja/hierarquia" element={<Hierarquia />} />
          <Route path="/igreja/hierarquia/:slug" element={<ClergyProfile />} />
          <Route path="/pedido-de-oracao" element={<PedidoOracao />} />
          <Route path="/pesquisa" element={<Pesquisa />} />
          {Object.entries(REDIRECTS).map(([from, to]) => (
            <Route key={from} path={from} element={<Navigate to={to} replace />} />
          ))}
          <Route path="/hierarquia/:slug" element={<ClergyRedirect />} />
          {/* Qualquer página institucional, artigo ou nova rota criada para um menu dinâmico */}
          <Route path="*" element={<ArticlePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
