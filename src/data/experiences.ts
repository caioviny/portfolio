/** Etapas da corrida, em ordem cronológica. */
export interface Milestone {
  id: string
  year: string
  period: string
  role: string
  company: string
  summary: string
  /** Texto da legenda, que abre quando o personagem toca nela */
  story: string
  /** `project` leva ao projeto no carrossel */
  tags: { label: string; project?: string }[]
}

export const milestones: Milestone[] = [
  {
    id: 'senai',
    year: '2022',
    period: '2022 a 2024',
    role: 'Primeiros passos',
    company: 'Técnico em Análise e Desenvolvimento de Sistemas, SENAI',
    summary: 'O curso técnico, com o primeiro trabalho na área já no meio do caminho.',
    story: 'Fiz o técnico em Análise e Desenvolvimento de Sistemas no SENAI entre 2022 e 2024. Foi dali que veio a base em lógica, banco de dados e desenvolvimento. Em maio de 2023, antes de terminar o curso, eu já estava trabalhando na MJ Sistemas.',
    tags: [{ label: 'Python' }, { label: 'Banco de dados' }, { label: 'Power BI' }],
  },
  {
    id: 'mj',
    year: '2023',
    period: 'Mai 2023 a out 2024',
    role: 'Desenvolvedor',
    company: 'MJ Sistemas, Salvador',
    summary: 'Regras de negócio, relatórios e suporte a sistemas de gestão em produção.',
    story: 'Trabalhei em uma empresa de sistemas para gestão empresarial. Participei da criação de fluxos e regras de negócio, desenvolvi funcionalidades e dei suporte aos clientes e aos sistemas em produção. Também administrei bancos MySQL e SQL Server, criei relatórios e dashboards, automatizei rotinas com scripts e cuidei da documentação técnica.',
    tags: [{ label: 'MySQL' }, { label: 'SQL Server' }, { label: 'Dashboards' }],
  },
  {
    id: 'tubomills',
    year: '2025',
    period: 'Fev 2025 a ago 2026',
    role: 'Desenvolvedor Full Stack',
    company: 'Tubomills, na EMBASA',
    summary: 'Quatro sistemas criados para a operação de saneamento.',
    story: 'Como terceirizado na EMBASA, criei soluções para modernizar os processos internos. O DSTOP organiza as demandas da pitometria, com SLA automatizado e alertas de prazo. O Tratágua controla os produtos químicos do tratamento de água, o Stoke cuida dos materiais do almoxarifado e o DSTOP BI mostra a evolução das demandas. Também fiz protótipos no Figma e modelagem de dados em PostGIS.',
    tags: [
      { label: 'DSTOP', project: 'dstop' },
      { label: 'Stoke', project: 'stoke' },
      { label: 'Tratágua', project: 'tratagua' },
      { label: 'DSTOP BI', project: 'dstopbi' },
    ],
  },
  {
    id: 'metro',
    year: '2026',
    period: 'Ago 2026 até hoje',
    role: 'Desenvolvedor de Sistemas',
    company: 'Metro Engenharia, na Geotecnologia da EMBASA',
    summary: 'Automações, ferramentas em Python e mapas que chegam ao campo.',
    story: 'Atuo como terceirizado no setor de Geotecnologia da EMBASA, com aplicações internas, automações e soluções geoespaciais. Uso Power Apps, Power Automate e Power BI na gestão de demandas, no estoque e no acompanhamento de operações. Em Python, desenvolvo ferramentas de análise de dados geográficos integradas ao PostgreSQL/PostGIS, e publico mapas com Lizmap e QFieldCloud.',
    tags: [{ label: 'SeePlace', project: 'seeplace' }, { label: 'Python' }, { label: 'PostGIS' }, { label: 'QFieldCloud' }],
  },
]
