import {
  Activity, AlarmClock, BellRing, Box, Boxes, CalendarRange, ChartColumn, ChartPie, ClipboardCheck, ClipboardList, Database,
  Eye, FileDown, FileOutput, FileText, Flag, FlaskConical, FolderOpen, Gauge, HardDriveDownload, History, Layers, LayoutGrid, Link, ListChecks,
  MapPinned, MessagesSquare, MousePointerClick, PackageOpen, QrCode, RefreshCw, Route, Ruler, ScanSearch, Search, ShieldCheck, ShoppingBag,
  ShoppingCart, Smartphone, Swords, Tags, TrendingUp, Users, WifiOff, type LucideIcon,
} from 'lucide-react'

export interface Feature { icon: LucideIcon; title: string; text: string }
/** Um ícone, um título curto e uma frase para cada coisa que o projeto faz. */
const f = (icon: LucideIcon, title: string, text: string): Feature => ({ icon, title, text })

export const features: Record<string, Feature[]> = {
  seeplace: [
    f(FolderOpen, 'Abre projetos QGIS', 'Lê .qgs, .qgz e GeoPackage locais, sem servidor e sem login.'),
    f(Box, 'Mapa 2D e 3D', 'Mapas base e relevo real, com modelo de terreno de 30\u00a0m embutido.'),
    f(Search, 'Pesquisa completa', 'Localidade, bairro, quadra, lote e matrícula, com tabela de atributos e filtros.'),
    f(Route, 'Rotas e medições', 'Rotas pelas vias, distância, área e perfil de declividade de redes.'),
    f(FileOutput, 'Exporta e relata', 'PNG, PDF, CSV, GeoJSON e KML, com relatórios de conclusão em PDF.'),
    f(HardDriveDownload, 'Funciona offline', 'É um .exe que roda sem permissão de administrador.'),
  ],
  rankea: [
    f(ListChecks, 'Listas de tudo', 'Qualquer assunto, com foto, notas e campos personalizados.'),
    f(LayoutGrid, 'Grade ou tier list', 'A pessoa escolhe como ver e organiza arrastando e soltando.'),
    f(Swords, 'Modo duelo', 'Compara dois itens por vez e monta o ranking pelas respostas.'),
    f(Users, 'Listas com amigos', 'Compartilha por código e todos veem as mudanças em tempo real.'),
    f(MessagesSquare, 'Comunidade', 'Lugar para publicar listas, curtir e comentar.'),
    f(WifiOff, 'Funciona offline', 'Com backup e temas claro e escuro.'),
  ],
  jwear: [
    f(ShoppingBag, 'Catálogo interativo', 'Filtros de busca rápidos para achar o produto.'),
    f(ShoppingCart, 'Carrinho dinâmico', 'Atualiza sem recarregar a página.'),
    f(Smartphone, 'Pronta para o celular', 'Interface responsiva, otimizada para comprar pelo telefone.'),
    f(ShieldCheck, 'Dados seguros', 'Estrutura em PHP para gerenciar os dados da loja.'),
    f(Eye, 'Design minimalista', 'Prende a atenção e facilita a venda.'),
  ],
  'neo-finance': [
    f(Gauge, 'Painel em tempo real', 'Resumo financeiro sempre atualizado.'),
    f(ChartPie, 'Gráficos interativos', 'Receitas e despesas em uma análise visual.'),
    f(Tags, 'Categorias inteligentes', 'Separa e classifica as movimentações.'),
    f(CalendarRange, 'Relatórios', 'Desempenho do mês e do ano em detalhes.'),
    f(TrendingUp, 'Previsão de gastos', 'Algoritmo em Python que estima gastos pelo histórico.'),
    f(FileDown, 'Exportação', 'Relatórios em PDF e CSV.'),
  ],
  dstopbi: [
    f(ClipboardList, 'Ordens de serviço', 'Controle e gestão em um painel visual.'),
    f(ChartColumn, 'Dados em gráficos', 'Transforma os registros do DSTOP em indicadores.'),
    f(Activity, 'Tempo real', 'Status e evolução das demandas.'),
    f(Database, 'Base organizada', 'Dados estruturados no SharePoint.'),
    f(Ruler, 'Métricas próprias', 'Criadas para o setor de pitometria.'),
  ],
  dstop: [
    f(ClipboardCheck, 'Gestão de chamados', 'Com fluxos de aprovação.'),
    f(AlarmClock, 'SLA automatizado', 'Controla o prazo de cada demanda e manda alertas.'),
    f(Flag, 'Prioridade automática', 'Cada demanda já chega categorizada e priorizada.'),
  ],
  stoke: [
    f(PackageOpen, 'Entrada e saída', 'Controle da movimentação de materiais.'),
    f(QrCode, 'Inventário com QR Code', 'Contagem em tempo real.'),
    f(BellRing, 'Estoque mínimo', 'Alertas automáticos quando o item está acabando.'),
    f(FileText, 'Relatórios', 'Toda a movimentação dos materiais.'),
    f(Link, 'Integração', 'Ligado ao sistema financeiro.'),
    f(Smartphone, 'Feito para o campo', 'Interface pensada primeiro para o celular.'),
  ],
  tratagua: [
    f(FlaskConical, 'Estoque de produtos', 'Controle digital dos produtos químicos em tempo real.'),
    f(ScanSearch, 'Rastreamento', 'Todo o ciclo de uso dos insumos nas estações.'),
    f(BellRing, 'Alertas por e-mail', 'Prazos de vencimento e níveis baixos de estoque.'),
    f(History, 'Histórico', 'Todas as movimentações em detalhes.'),
  ],
  'plugins-qgis': [
    f(Boxes, 'Vários plugins', 'Dedicados às rotinas do setor comercial.'),
    f(MousePointerClick, 'Telas fáceis de usar', 'Interfaces personalizadas em PyQt5.'),
    f(Layers, 'Análises em lote', 'Mapas e dados geográficos processados de forma automática.'),
    f(RefreshCw, 'Direto no banco', 'Conexão com PostgreSQL e PostGIS.'),
    f(MapPinned, 'Conferência no mapa', 'Scripts que validam os dados sozinhos.'),
  ],
}
