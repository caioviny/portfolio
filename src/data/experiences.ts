export interface Experience {
  company: string
  position: string
  period: string
  location: string
  description: string
  responsibilities: string[]
  color: string
}

export const experiences: Experience[] = [
  {
    company: 'Metro Engenharia',
    position: 'Desenvolvedor de Sistemas',
    period: 'Ago 2026 - Atualmente',
    location: 'Terceirizado na EMBASA · Setor de Geotecnologia — Camaçari, BA',
    description: 'Atuo como desenvolvedor terceirizado no setor de Geotecnologia da EMBASA, desenvolvendo aplicações internas, automações e soluções geoespaciais voltadas à modernização dos processos.',
    responsibilities: [
      'Desenvolvimento de aplicações internas e automações com Power Apps, Power Automate e Power BI',
      'Criação de soluções para gestão de demandas, controle de estoque e acompanhamento de operações',
      'Desenvolvimento de ferramentas em Python para análise de dados geográficos e integração com PostgreSQL/PostGIS',
      'Atuação com infraestrutura e publicação de soluções geoespaciais utilizando Lizmap e QFieldCloud',
    ],
    color: '#0066FF',
  },
  {
    company: 'Tubomills',
    position: 'Desenvolvedor Full Stack',
    period: 'Fev 2025 - Ago 2026',
    location: 'Terceirizado na EMBASA — Camaçari, BA',
    description: 'Atuei como Desenvolvedor Full Stack terceirizado na EMBASA, empresa referência em saneamento na Bahia, desenvolvendo soluções tecnológicas voltadas à modernização e à otimização dos processos internos.',
    responsibilities: [
      'Desenvolvimento do DSTOP, aplicativo de gestão de demandas da pitometria com SLA automatizado e alertas de prazo',
      'Desenvolvimento do Tratágua, para controle dos produtos químicos usados no tratamento de água',
      'Desenvolvimento do Stoke, para controle de entrada e saída de materiais do almoxarifado',
      'Criação do DSTOP BI, painel no Power BI com o status e a evolução das demandas',
      'Protótipos de interfaces no Figma e modelagem de dados em PostGIS',
    ],
    color: '#7C3AED',
  },
  {
    company: 'MJ Sistemas',
    position: 'Desenvolvedor',
    period: 'Mai 2023 - Out 2024',
    location: 'Sistemas de gestão empresarial — Salvador, BA',
    description: 'Atuei em empresa especializada no desenvolvimento de sistemas para gestão empresarial, participando da criação de fluxos e regras de negócio, desenvolvimento de funcionalidades, suporte técnico aos clientes e manutenção de sistemas.',
    responsibilities: [
      'Desenvolvimento de funcionalidades, implementação de regras de negócio e suporte a sistemas em produção',
      'Administração de bancos de dados MySQL e SQL Server',
      'Criação de relatórios e dashboards para análise de dados',
      'Automação de rotinas com scripts',
      'Documentação técnica de sistemas e processos',
    ],
    color: '#00D084',
  },
]
