export interface Certification {
  id: string
  title: string
  issuer: string
  /** Como aparece no certificado */
  date: string
  year: string
  /** O assunto em palavras simples, para quem não é da área */
  what: string
  area: AreaId
}

export type AreaId = 'base' | 'mapas' | 'codigo' | 'dados' | 'ia' | 'idioma'
export const areas: Record<AreaId, { label: string; color: string }> = {
  base: { label: 'Curso técnico', color: '#2F7BFF' },
  mapas: { label: 'Mapas', color: '#8B5CF6' },
  codigo: { label: 'Programação', color: '#00A874' },
  dados: { label: 'Dados', color: '#F2A20C' },
  ia: { label: 'Inteligência artificial', color: '#0FA3B8' },
  idioma: { label: 'Idioma', color: '#E5488F' },
}

/** Do mais recente ao mais antigo; o curso técnico abre a lista porque é a base de tudo. */
export const certifications: Certification[] = [
  { id: '1', title: 'Análise e Desenvolvimento de Sistemas', issuer: 'SENAI', date: '2022 a 2024', year: '2024', area: 'base', what: 'Curso técnico: como planejar, programar e manter um sistema.' },
  { id: '2', title: 'QGIS Plugin Development with Python', issuer: 'Udemy', date: 'Outubro de 2025', year: '2025', area: 'mapas', what: 'Criar botões e ferramentas novas dentro do QGIS, um programa de mapas.' },
  { id: '3', title: 'Geoprocessamento com QGIS', issuer: 'Udemy', date: 'Dezembro de 2024', year: '2024', area: 'mapas', what: 'Montar mapas e cruzar informações pelo lugar onde elas acontecem.' },
  { id: '8', title: 'Inglês Intermediário, EF SET B1', issuer: 'EF SET', date: 'Dezembro de 2024', year: '2024', area: 'idioma', what: 'Inglês de nível intermediário, medido por um teste internacional.' },
  { id: '4', title: 'Introduction to Programming Using Python', issuer: 'Ada', date: 'Novembro de 2024', year: '2024', area: 'codigo', what: 'Os fundamentos da programação, com a linguagem Python.' },
  { id: '5', title: 'Prompt Engineering', issuer: 'Ada', date: 'Outubro de 2024', year: '2024', area: 'ia', what: 'Como pedir as coisas certas a uma inteligência artificial.' },
  { id: '6', title: 'Introdução à Análise de Dados com Power BI', issuer: 'Fundação Bradesco', date: 'Setembro de 2024', year: '2024', area: 'dados', what: 'Transformar tabelas em painéis que qualquer pessoa entende.' },
  { id: '7', title: 'Administrando Banco de Dados', issuer: 'Fundação Bradesco', date: 'Setembro de 2024', year: '2024', area: 'dados', what: 'Guardar, proteger e organizar as informações de um sistema.' },
  { id: '9', title: 'Introdução ao Desenvolvimento Full Stack com XP Inc.', issuer: 'DIO', date: 'Setembro de 2024', year: '2024', area: 'codigo', what: 'As duas metades de um site: a que a pessoa vê e a que roda no servidor.' },
  { id: '10', title: 'NLW Journey, Python', issuer: 'Rocketseat', date: 'Julho de 2024', year: '2024', area: 'codigo', what: 'Construir a parte do servidor de um aplicativo de viagens, em poucos dias.' },
]
