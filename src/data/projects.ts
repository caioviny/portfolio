import capa_seeplace from '../assets/seeplace/capa.svg'
import tela01_seeplace from '../assets/seeplace/tela-01.webp'
import tela02_seeplace from '../assets/seeplace/tela-02.webp'
import tela03_seeplace from '../assets/seeplace/tela-03.webp'
import tela04_seeplace from '../assets/seeplace/tela-04.webp'
import tela05_seeplace from '../assets/seeplace/tela-05.webp'
import tela06_seeplace from '../assets/seeplace/tela-06.webp'
import tela07_seeplace from '../assets/seeplace/tela-07.webp'
import video_seeplace from '../assets/seeplace/demo.mp4'

import homeImg_jwear from '../assets/jwear/home.png'
import Session2_jwear from '../assets/jwear/img_02.png'
import Session3_jwear from '../assets/jwear/img_03.png'
import Session4_jwear from '../assets/jwear/img_04.png'
import Session5_jwear from '../assets/jwear/img_05.png'

import homeImg_neo from '../assets/neofinance/homeImg_neo.png'
import Session2_neo from '../assets/neofinance/img_02.png'
import Session3_neo from '../assets/neofinance/img_03.png'
import Session4_neo from '../assets/neofinance/img_04.png'
import Session5_neo from '../assets/neofinance/img_05.png'
import Session6_neo from '../assets/neofinance/img_06.png'
import Session7_neo from '../assets/neofinance/img_07.png'
import Session8_neo from '../assets/neofinance/img_08.png'
import Session9_neo from '../assets/neofinance/img_09.png'

/** Telas numeradas de um projeto, em ordem. */
const shots = import.meta.glob<string>('../assets/{dstop,rankea}/tela-*.webp', { eager: true, query: '?url', import: 'default' })
const screensOf = (folder: string) => Object.keys(shots).filter(k => k.includes(`/${folder}/`)).sort().map(k => shots[k])

import homeImg_tratagua from '../assets/tratagua/home.jpg'
import Session2_tratagua from '../assets/tratagua/img_02.jpg'
import Session3_tratagua from '../assets/tratagua/img_03.jpg'
import Session4_tratagua from '../assets/tratagua/img_04.jpg'
import Session5_tratagua from '../assets/tratagua/img_05.jpg'
import Session6_tratagua from '../assets/tratagua/img_06.jpg'
import Session7_tratagua from '../assets/tratagua/img_07.jpg'

import imgDstopBi from '../assets/dstop_bi/img_01.png'

import homeImg_stoke from '../assets/stoke/home.png'
import Session2_stoke from '../assets/stoke/img_01.png'
import Session3_stoke from '../assets/stoke/img_02.png'
import Session4_stoke from '../assets/stoke/img_03.png'
import Session5_stoke from '../assets/stoke/img_04.png'
import Session6_stoke from '../assets/stoke/img_05.png'
import Session7_stoke from '../assets/stoke/img_06.png'
import Session8_stoke from '../assets/stoke/img_07.png'
import Session9_stoke from '../assets/stoke/img_08.png'

export interface Project {
  id: string
  title: string
  /** Nome curto, em destaque no carrossel */
  name: string
  /** O que o projeto é, em poucas palavras */
  kind: string
  /** Cor do ambiente 3D do projeto */
  accent: string
  description: string
  details: string
  technologies: string[]
  images: string[]
  features: string[]
  /** Legenda de cada imagem, na mesma ordem de images */
  captions?: string[]
  /** Vídeo de demonstração exibido abaixo da galeria */
  video?: string
  isMobile?: boolean
  /** Largura ÷ altura das telas do celular; sem isto, 9:16 */
  screenRatio?: number
}

export const projects: Project[] = [
  {
    id: 'seeplace',
    title: 'SeePlace — Visualizador GIS Desktop',
    name: 'SeePlace',
    kind: 'Visualizador GIS para desktop',
    accent: '#0B7F73',
    description: 'Aplicativo desktop que abre projetos QGIS e exibe os dados de arquivos GeoPackage locais — offline, sem servidor e sem login.',
    details: 'Arquitetei e desenvolvi o SeePlace, um visualizador de mapas desktop que usa o próprio projeto QGIS (.qgs/.qgz) como modelo — grupos, camadas, simbologia e CRS — e exibe os dados direto de arquivos GeoPackage locais, sem depender de servidor, banco de dados remoto ou usuário e senha. O leitor de GeoPackage foi escrito do zero com sqlite3 e um parser WKB próprio, sem GDAL, o que deixa o programa leve e fácil de distribuir: ele é entregue como um .exe que roda sem permissão de administrador. Além do mapa 2D, tem modo 3D com relevo real, pesquisa por localidade, bairro, quadra, lote e matrícula, rotas pelas vias, medição, perfil de declividade e geração de relatórios em PDF. O projeto está em produção.',
    technologies: ['Python', 'PySide6 (Qt)', 'MapLibre GL JS', 'SQLite / GeoPackage', 'QtWebEngine', 'PyInstaller'],
    images: [
      capa_seeplace,
      tela01_seeplace,
      tela02_seeplace,
      tela03_seeplace,
      tela04_seeplace,
      tela05_seeplace,
      tela06_seeplace,
      tela07_seeplace,
    ],
    captions: [
      'Capa do projeto',
      'Central de projetos: escolha um projeto e abra o mapa',
      'Consulta aos atributos de um trecho da rede',
      'Rastreamento de tubulações a partir de um trecho da rede',
      'Anotações desenhadas direto no mapa',
      'Relevo em 3D com as camadas sobre o terreno',
      'Geração de relatório em PDF de um bairro',
      'Relatório em PDF gerado pelo SeePlace',
    ],
    video: video_seeplace,
    features: [
      'Leitura de projetos QGIS (.qgs/.qgz) e de dados GeoPackage locais, sem servidor e sem login',
      'Mapa 2D com mapas base e modo 3D com relevo real (modelo de terreno de 30 m embutido)',
      'Pesquisa por localidade, bairro, quadra, lote e matrícula, com tabela de atributos e filtros',
      'Rotas pelas vias, medição de distância e área e perfil de declividade de redes',
      'Exportação em PNG, PDF, CSV, GeoJSON e KML e relatórios de conclusão em PDF',
      'Funciona offline e é distribuído como .exe que roda sem permissão de administrador',
    ],
  },
  {
    id: 'rankea',
    title: 'Rankea — Rankings pessoais e coleções',
    name: 'Rankea',
    kind: 'App de rankings pessoais',
    accent: '#8A6A3B',
    description: 'Aplicativo para ranquear de tudo: filmes, restaurantes, perfumes, jogos. Cada lista vira uma grade de fotos ou uma tier list para arrastar.',
    details: 'Criei o Rankea para quem gosta de dar nota às coisas. A pessoa monta uma lista de qualquer assunto, coloca foto, nome e nota em cada item, escolhe o que quer avaliar e vê o ranking se formar sozinho, em grade ou em tier list. No modo duelo, o app mostra dois itens por vez, pergunta qual é melhor e monta a ordem pelas respostas. As listas ficam guardadas no próprio aparelho e funcionam sem internet. Quem quiser pode compartilhar com amigos, que acompanham as mudanças em tempo real, ou publicar na comunidade, com curtidas e comentários. O Rankea roda no navegador, pode ser instalado no iPhone e no computador e tem versão para Android.',
    technologies: ['React', 'TypeScript', 'Supabase', 'Capacitor (Android)', 'Framer Motion', 'PWA'],
    images: screensOf('rankea'),
    captions: [
      'Início com as listas da pessoa',
      'Tier list: arraste cada item para a sua categoria',
      'Lista em grade, ordenada pela nota',
      'Modo duelo: escolha entre dois e o ranking se monta',
      'Detalhe do item, com uma nota para cada critério',
      'Imagem pronta para publicar nos Stories',
      'Tema escuro',
    ],
    features: [
      'Listas de qualquer assunto, com foto, notas e campos personalizados',
      'Visualização em grade ou em tier list, com arrastar e soltar',
      'Modo duelo, que monta o ranking comparando dois itens por vez',
      'Compartilhamento com amigos por código, com atualização em tempo real',
      'Comunidade para publicar listas, curtir e comentar',
      'Funciona offline, com backup e temas claro e escuro',
    ],
    isMobile: true,
  },
  {
    id: 'jwear',
    title: 'E-commerce de Moda — JWEAR',
    name: 'JWEAR',
    kind: 'E-commerce de moda',
    accent: '#8A5A34',
    description: 'Desenvolvimento de uma loja virtual completa voltada para o público jovem, com foco em design moderno, carregamento rápido e foco em conversão.',
    details: 'Desenvolvi a JWEAR, uma plataforma de e-commerce criada do zero para oferecer uma experiência de compra online fluida e visualmente atraente. Utilizando HTML, CSS e JavaScript na interface, foquei em uma navegação intuitiva onde o usuário consegue explorar os produtos sem distrações. No backend, utilizei PHP para gerenciar o fluxo das informações e a persistência do carrinho de compras. O projeto foi totalmente planejado para ser leve e responsivo, garantindo que o processo de escolha e fechamento do pedido funcione perfeitamente em qualquer dispositivo mobile.',
    technologies: ['HTML', 'CSS', 'JavaScript', 'PHP'],
    images: [
      homeImg_jwear,
      Session2_jwear,
      Session3_jwear,
      Session4_jwear,
      Session5_jwear,
    ],
    features: [
      'Catálogo interativo com filtros de busca rápidos para produtos',
      'Sistema dinâmico de carrinho de compras com atualização sem recarregar a página',
      'Interface totalmente responsiva e otimizada para compras pelo celular',
      'Estruturação em PHP para o gerenciamento seguro de dados da loja',
      'Design minimalista focado em reter a atenção do usuário e facilitar a venda',
    ],
  },
  {
    id: 'neo-finance',
    title: 'Plataforma de Gestão Financeira — NEO FINANCE',
    name: 'Neo Finance',
    kind: 'Gestão financeira pessoal',
    accent: '#0A8240',
    description: 'Desenvolvimento de uma aplicação web completa para controle de finanças pessoais, com gráficos interativos e inteligência artificial para previsão de gastos.',
    details: 'Desenvolvi o NEO FINANCE, um sistema web completo focado em trazer clareza para a gestão financeira pessoal. A plataforma une um backend estruturado em PHP e Python com um banco de dados PostgreSQL para processar e categorizar transações de forma inteligente. Na interface, utilizei JavaScript junto com a biblioteca Chart.js para criar painéis interativos que mostram para onde o dinheiro está indo. O grande diferencial foi a implementação de scripts em Python que analisam o histórico do usuário para prever gastos futuros, ajudando no planejamento financeiro de longo prazo.',
    technologies: ['HTML', 'CSS', 'JavaScript', 'PHP', 'Python', 'Chart.js', 'PostgreSQL'],
    images: [
      homeImg_neo,
      Session2_neo,
      Session3_neo,
      Session4_neo,
      Session5_neo,
      Session6_neo,
      Session7_neo,
      Session8_neo,
      Session9_neo,
    ],
    features: [
      'Painel de controle com atualização e resumo financeiro em tempo real',
      'Gráficos dinâmicos e interativos para análise visual de receitas e despesas',
      'Sistema inteligente para separação e categorização de movimentações',
      'Geração de relatórios de desempenho mensais e anuais detalhados',
      'Algoritmo preditivo em Python para estimar gastos baseados no histórico',
      'Ferramenta para exportação rápida de relatórios nos formatos PDF e CSV',
    ],
  },
  {
    id: 'dstopbi',
    title: 'Dashboard de Monitoramento — DSTOP BI',
    name: 'DSTOP BI',
    kind: 'Painel de monitoramento',
    accent: '#1D4FA3',
    description: 'Desenvolvimento de painel gerencial em Power BI para o setor de pitometria da EMBASA, focado no acompanhamento de status e evolução de demandas.',
    details: 'Desenvolvi um dashboard completo no Power BI integrado aos dados do aplicativo DSTOP para ajudar o setor de pitometria a monitorar suas operações. A solução transforma os registros em gráficos inteligentes, métricas de tempo e indicadores visuais simples de entender. Com isso, a equipe passou a ter uma visão clara e em tempo real sobre o andamento dos serviços, gargalos no fluxo de trabalho e desempenho das demandas, facilitando a tomada de decisões estratégicas.',
    technologies: ['Power BI', 'SharePoint'],
    images: [
      imgDstopBi,
    ],
    features: [
      'Painel visual integrado para controle e gestão de ordens de serviço',
      'Transformação de dados brutos do app DSTOP em indicadores gráficos',
      'Acompanhamento em tempo real do status e evolução das demandas',
      'Estruturação e organização da base de dados utilizando o SharePoint',
      'Criação de métricas personalizadas para o setor de pitometria',
    ],
  },
  {
    id: 'dstop',
    title: 'DSTOP',
    name: 'DSTOP',
    kind: 'Gestão de demandas',
    accent: '#5546E0',
    description: 'Sistema inteligente para gestão de demandas e acompanhamento de atividades.',
    details: 'O DSTOP é um aplicativo inteligente de gerenciamento de demandas desenvolvido para otimizar o fluxo de atendimento e acompanhamento das atividades do setor de Pitometria da EMBASA. A solução automatiza o controle de SLA (Service Level Agreement) e torna o recebimento e tratamento das informações mais ágil e eficiente, promovendo uma comunicação mais próxima entre a equipe administrativa e os profissionais de campo responsáveis pela execução das demandas. Com isso, o sistema proporciona maior rastreabilidade, rapidez no fluxo operacional e melhor acompanhamento do andamento das atividades designadas.',
    technologies: ['PowerApps', 'SharePoint', 'Power Automate'],
    images: screensOf('dstop'),
    captions: [
      'Abertura do aplicativo',
      'Entrada com usuário e senha',
      'Painel de quem programa as demandas',
      'Atalhos do sistema',
      'Equipe e o papel de cada pessoa',
      'Painel de quem executa em campo',
      'Retorno da demanda, com local, data e fotos',
      'Registros fotográficos do serviço',
    ],
    screenRatio: 480 / 998,
    features: [
      'Gestão de chamados com fluxos de aprovação',
      'SLA automatizado e alertas de prazo',
      'Categorização e priorização automática',
    ],
    isMobile: true,
  },

  {
    id: 'stoke',
    title: 'Stoke',
    name: 'Stoke',
    kind: 'Controle de estoque',
    accent: '#13728F',
    description: 'Aplicativo para gestão de estoque do almoxarifado da EMBASA, com controle de entrada e saída.',
   details: 'Stoke é um aplicativo de controle de estoque desenvolvido com Power Apps para o almoxarifado da EMBASA. O sistema permite a categorização de itens, movimentações de entrada e saída de materiais, adição de novos produtos e gerenciamento inteligente do estoque de forma intuitiva e prática, diretamente na palma da mão.',
    technologies: ['Power Automate', 'Power BI', 'SharePoint', 'PowerApps'],
    images: [
      homeImg_stoke,
      Session2_stoke,
      Session3_stoke,
      Session4_stoke,
      Session5_stoke,
      Session6_stoke,
      Session7_stoke,
      Session8_stoke,
      Session9_stoke,
    ],
    features: [
      'Controle de entrada e saída de materiais',
      'Inventário em tempo real com QR Code',
      'Alertas automáticos de estoque mínimo',
      'Relatórios de movimentação',
      'Integração com sistema financeiro',
      'Interface mobile-first para uso em campo',
    ],
    isMobile: true,
  },
  {
    id: 'tratagua',
    title: 'Sistema de Gestão de Insumos — Tratágua',
    name: 'Tratágua',
    kind: 'Gestão de insumos',
    accent: '#0B55B5',
    description: 'Aplicativo móvel desenvolvido para o controle, rastreamento e gestão dos produtos químicos utilizados no tratamento de água da EMBASA.',
    details: 'Desenvolvi o Tratágua, um aplicativo mobile utilizando Power Apps para digitalizar e organizar o controle dos produtos químicos usados nas estações de tratamento da EMBASA. O sistema permite acompanhar de perto a entrada e saída de cada produto, registrar históricos de movimentação e garantir que o uso esteja alinhado com as normas ambientais. Além disso, integrei alertas automáticos para evitar o vencimento de insumos no estoque.',
    technologies: ['PowerApps', 'Power Automate', 'SharePoint'],
    images: [
      homeImg_tratagua,
      Session2_tratagua,
      Session3_tratagua,
      Session4_tratagua,
      Session5_tratagua,
      Session6_tratagua,
      Session7_tratagua,
    ],
    features: [
      'Controle digital e em tempo real do estoque de produtos químicos',
      'Rastreamento completo do ciclo de uso dos insumos nas estações',
      'Alertas automáticos via e-mail sobre prazos de vencimento e níveis baixos de estoque',
      'Histórico detalhado de movimentações',
    ],
    isMobile: true,
  },

  {
    id: 'plugins-qgis',
    title: 'Desenvolvimento de Plugins para Automatização no QGIS',
    name: 'Plugins QGIS',
    kind: 'Automação de geoprocessamento',
    accent: '#4C7A1E',
    description: 'Criação de ferramentas personalizadas em Python para automatizar tarefas e análises geográficas do setor comercial da EMBASA.',
    details: 'Participei ativamente do desenvolvimento de vários plugins dedicados para o QGIS, focados em resolver gargalos do setor comercial. Utilizando Python e PyQt5, criamos interfaces visuais fáceis de usar que ajudam a equipe a lidar com dados de geoprocessamento no dia a dia. Essas ferramentas automatizam tarefas repetitivas, como a geração de relatórios de mapas, validação de dados geográficos e análise espacial, além de conectar o QGIS direto com os bancos de dados corporativos para que as informações fiquem sempre atualizadas.',
    technologies: ['Python', 'PyQt5', 'QGIS API', 'PostgreSQL', 'PostGIS'],
    images: [
      'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=800&q=80',
      'https://images.unsplash.com/photo-1542903660-eedba2cda473?w=800&q=80',
      'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=800&q=80',
    ],
    features: [
      'Criação de múltiplos plugins dedicados para rotinas do setor comercial',
      'Desenvolvimento de interfaces visuais personalizadas e fáceis de usar com PyQt5',
      'Automatização de análises de mapas e processamento de dados geográficos em lote',
      'Conexão direta dos plugins com bancos de dados PostgreSQL/PostGIS',
      'Criação de scripts automáticos para conferência e validação de dados no mapa',
    ],
  },
]
