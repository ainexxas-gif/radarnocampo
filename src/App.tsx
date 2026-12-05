import { HashRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Inicio from './pages/Inicio'
import Clientes from './pages/Clientes'
import ClienteForm from './pages/ClienteForm'
import ClienteDetalhe from './pages/ClienteDetalhe'
import PropriedadeForm from './pages/PropriedadeForm'
import HistoricoVisitas from './pages/HistoricoVisitas'
import PropriedadeDetalhe from './pages/PropriedadeDetalhe'
import TalhaoForm from './pages/TalhaoForm'
import Visitas from './pages/Visitas'
import AnaliseSoloForm from './pages/AnaliseSolo'
import Agronomica from './pages/Agronomica'
import ProdutoForm from './pages/ProdutoForm'
import AgendarVisita from './pages/AgendarVisita'
import VisitaForm from './pages/VisitaForm'
import VisitaDetalhe from './pages/VisitaDetalhe'
import Config from './pages/Config'
import Areas from './pages/Areas'
import Admin from './pages/Admin'
import Equipe from './pages/Equipe'
import DefinirSenha from './pages/DefinirSenha'
import Sincronizacao from './pages/Sincronizacao'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="areas" element={<Areas />} />
          <Route path="areas/nova" element={<PropriedadeForm />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="clientes/novo" element={<ClienteForm />} />
          <Route path="clientes/:id" element={<ClienteDetalhe />} />
          <Route path="clientes/:id/editar" element={<ClienteForm />} />
          <Route path="clientes/:id/historico" element={<HistoricoVisitas de="cliente" />} />
          <Route path="propriedades/nova" element={<PropriedadeForm />} />
          <Route path="propriedades/:id" element={<PropriedadeDetalhe />} />
          <Route path="propriedades/:id/editar" element={<PropriedadeForm />} />
          <Route path="propriedades/:id/historico" element={<HistoricoVisitas de="propriedade" />} />
          <Route path="talhoes/novo" element={<TalhaoForm />} />
          <Route path="talhoes/:id/editar" element={<TalhaoForm />} />
          <Route path="agronomica" element={<Agronomica />} />
          <Route path="produtos/novo" element={<ProdutoForm />} />
          <Route path="produtos/:id/editar" element={<ProdutoForm />} />
          <Route path="analises/nova" element={<AnaliseSoloForm />} />
          <Route path="analises/:id/editar" element={<AnaliseSoloForm />} />
          <Route path="visitas" element={<Visitas />} />
          <Route path="visitas/nova" element={<VisitaForm />} />
          <Route path="visitas/agendar" element={<AgendarVisita />} />
          <Route path="visitas/:id/agendamento" element={<AgendarVisita />} />
          <Route path="visitas/:id/executar" element={<VisitaForm executar />} />
          <Route path="visitas/:id" element={<VisitaDetalhe />} />
          <Route path="visitas/:id/editar" element={<VisitaForm />} />
          <Route path="config" element={<Config />} />
          <Route path="admin" element={<Admin />} />
          <Route path="equipe" element={<Equipe />} />
          <Route path="definir-senha" element={<DefinirSenha />} />
          <Route path="sincronizacao" element={<Sincronizacao />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
