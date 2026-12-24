/** Etapas da corrida, em ordem cronológica. */
export interface Milestone {
  id: string
  year: string
  period: string
  role: string
  company: string
  summary: string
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
    tags: [{ label: 'Python' }, { label: 'Banco de dados' }, { label: 'Power BI' }],
  },
  {
    id: 'mj',
    year: '2023',
    period: 'Mai 2023 a out 2024',
    role: 'Desenvolvedor',
    company: 'MJ Sistemas, Salvador',
    summary: 'Regras de negócio, relatórios e suporte a sistemas de gestão em produção.',
    tags: [{ label: 'MySQL' }, { label: 'SQL Server' }, { label: 'Dashboards' }],
  },
  {
    id: 'tubomills',
    year: '2025',
    period: 'Fev 2025 a ago 2026',
    role: 'Desenvolvedor Full Stack',
    company: 'Tubomills, na EMBASA',
    summary: 'Quatro sistemas criados para a operação de saneamento.',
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
    tags: [{ label: 'SeePlace', project: 'seeplace' }, { label: 'Python' }, { label: 'PostGIS' }, { label: 'QFieldCloud' }],
  },
]
