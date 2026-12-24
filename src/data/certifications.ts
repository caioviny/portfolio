export interface Certification {
  id: string
  title: string
  issuer: string
  date: string
  color: string
  category: string
}

export const certifications: Certification[] = [
  { id: '1',  title: 'Análise e Desenvolvimento de Sistemas', issuer: 'SENAI',              date: '2022 – 2024', color: '#0066FF', category: 'Formação Técnica'  },
  { id: '2',  title: 'QGIS Plugin Development with Python',   issuer: 'Udemy',              date: 'Out 2025',    color: '#7C3AED', category: 'Geoprocessamento' },
  { id: '3',  title: 'Geoprocessamento com QGIS',             issuer: 'Udemy',              date: 'Dez 2024',    color: '#7C3AED', category: 'Geoprocessamento' },
  { id: '4',  title: 'Introduction to Programming Using Python', issuer: 'Ada',             date: 'Nov 2024',    color: '#00D084', category: 'Desenvolvimento'  },
  { id: '5',  title: 'Prompt Engineering',                    issuer: 'Ada',                date: 'Out 2024',    color: '#00D084', category: 'Inteligência Artificial' },
  { id: '6',  title: 'Introdução à Análise de Dados – Power BI', issuer: 'Fund. Bradesco', date: 'Set 2024',    color: '#F59E0B', category: 'Dados & BI'       },
  { id: '7',  title: 'Administrando Banco de Dados',           issuer: 'Fund. Bradesco',    date: 'Set 2024',    color: '#F59E0B', category: 'Dados & BI'       },
  { id: '8',  title: 'Inglês Intermediário – EF SET B1',       issuer: 'EF SET',            date: 'Dez 2024',    color: '#EC4899', category: 'Idiomas'         },
  { id: '9',  title: 'Introdução ao Desenvolvimento Full Stack com XP Inc.', issuer: 'DIO', date: 'Set 2024',   color: '#0066FF', category: 'Desenvolvimento'  },
  { id: '10', title: 'NLW Journey – Python',                   issuer: 'Rocketseat',        date: 'Jul 2024',    color: '#8B5CF6', category: 'Desenvolvimento'  },
]
