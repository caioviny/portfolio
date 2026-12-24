export interface SkillCategory {
  title: string
  color: string
  bgColor: string
  skills: string[]
}

export const skillCategories: SkillCategory[] = [
  {
    title: 'Desenvolvimento',
    color: '#0066FF',
    bgColor: 'rgba(0, 102, 255, 0.08)',
    skills: ['JavaScript', 'Python', 'PHP', 'Java', 'React', 'TypeScript', 'Full Stack'],
  },
  {
    title: 'Banco de Dados',
    color: '#00D084',
    bgColor: 'rgba(0, 208, 132, 0.08)',
    skills: ['MySQL', 'SQL Server', 'PostgreSQL', 'PostGIS', 'Administração'],
  },
  {
    title: 'Geoprocessamento',
    color: '#7C3AED',
    bgColor: 'rgba(124, 58, 237, 0.08)',
    skills: ['QGIS', 'Plugins Python', 'Análise Geoespacial', 'Lizmap', 'QFieldCloud', 'GeoPandas'],
  },
  {
    title: 'Power Platform',
    color: '#DB2777',
    bgColor: 'rgba(219, 39, 119, 0.08)',
    skills: ['Power Apps', 'Power Automate', 'Power BI', 'Dataverse', 'Fluxos de Processo'],
  },
  {
    title: 'Ferramentas',
    color: '#EA580C',
    bgColor: 'rgba(234, 88, 12, 0.08)',
    skills: ['Figma', 'Git', 'VS Code', 'Ubuntu Server', 'Docker', 'Cloudflare', 'Nginx'],
  },
  {
    title: 'Qualidades',
    color: '#059669',
    bgColor: 'rgba(5, 150, 105, 0.08)',
    skills: ['Proativo', 'Comunicativo', 'Empenhado', 'Resolutivo', 'Analítico', 'Organizado'],
  },
]
