/** Habilidades por área. `what` diz em uma frase, em palavras simples, para que serve cada área. */
export interface SkillGroup { title: string; what: string; skills: string[] }

export const skillGroups: SkillGroup[] = [
  {
    title: 'Desenvolvimento de software',
    what: 'Escrever os programas: o que a pessoa vê na tela e o que roda por trás dela.',
    skills: ['JavaScript', 'TypeScript', 'React', 'Python', 'PHP', 'Java', 'Full Stack'],
  },
  {
    title: 'Bancos de dados',
    what: 'Guardar informação com segurança e encontrá-la rápido depois.',
    skills: ['PostgreSQL', 'PostGIS', 'MySQL', 'SQL Server', 'Administração'],
  },
  {
    title: 'Mapas e dados geográficos',
    what: 'Transformar endereços, redes e terrenos em mapas que ajudam a decidir.',
    skills: ['QGIS', 'Plugins Python', 'Análise Geoespacial', 'Lizmap', 'QFieldCloud', 'GeoPandas'],
  },
  {
    title: 'Apps e automação Microsoft',
    what: 'Trocar planilha e papel por aplicativos e tarefas que andam sozinhas.',
    skills: ['Power Apps', 'Power Automate', 'Power BI', 'Dataverse', 'Fluxos de Processo'],
  },
  {
    title: 'Ferramentas e servidores',
    what: 'O que coloca um sistema no ar e o mantém funcionando.',
    skills: ['Figma', 'Git', 'VS Code', 'Ubuntu Server', 'Docker', 'Nginx', 'Cloudflare'],
  },
  {
    title: 'Como eu trabalho',
    what: 'O jeito que levo para qualquer projeto.',
    skills: ['Proativo', 'Comunicativo', 'Empenhado', 'Resolutivo', 'Analítico', 'Organizado'],
  },
]
