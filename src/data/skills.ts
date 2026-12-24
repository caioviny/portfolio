/** Uma tecla do teclado de Habilidades: o nome e o que é, em palavras simples. */
export interface Skill { name: string; what: string; projects?: string[] }
export interface SkillGroup { id: string; title: string; short: string; color: string; what: string; skills: Skill[] }

export const skillGroups: SkillGroup[] = [
  {
    id: 'dev', title: 'Desenvolvimento de software', short: 'Programação', color: '#0066FF',
    what: 'Escrever os programas: o que a pessoa vê na tela e o que roda por trás dela.',
    skills: [
      { name: 'JavaScript', what: 'A linguagem que faz as páginas da internet reagirem a quem usa.', projects: ['jwear', 'neo-finance'] },
      { name: 'TypeScript', what: 'JavaScript com regras a mais, para achar o erro antes de o usuário achar.' },
      { name: 'React', what: 'Monta telas com peças que se encaixam. Este site é feito com ele.' },
      { name: 'Python', what: 'A linguagem que uso para automatizar tarefas e tratar dados e mapas.', projects: ['seeplace', 'plugins-qgis', 'neo-finance'] },
      { name: 'PHP', what: 'Roda no servidor e entrega a página pronta para quem acessa.', projects: ['jwear', 'neo-finance'] },
      { name: 'Java', what: 'Linguagem comum em sistemas grandes, de bancos a aplicativos.' },
      { name: 'Full Stack', what: 'Cuidar do sistema inteiro: tela, regras, banco de dados e servidor.' },
    ],
  },
  {
    id: 'db', title: 'Bancos de dados', short: 'Dados', color: '#00A86B',
    what: 'Guardar informação com segurança e encontrá-la rápido depois.',
    skills: [
      { name: 'PostgreSQL', what: 'Banco de dados robusto e gratuito, usado de sites a órgãos públicos.', projects: ['neo-finance', 'plugins-qgis'] },
      { name: 'PostGIS', what: 'Ensina o banco de dados a entender mapas: distâncias, áreas e trajetos.', projects: ['plugins-qgis'] },
      { name: 'MySQL', what: 'Um dos bancos de dados mais usados em sites e sistemas de gestão.' },
      { name: 'SQL Server', what: 'O banco de dados da Microsoft, comum em empresas.' },
      { name: 'Administração', what: 'Manter o banco no ar: cópias de segurança, acessos e desempenho.' },
    ],
  },
  {
    id: 'geo', title: 'Mapas e dados geográficos', short: 'Mapas', color: '#7C3AED',
    what: 'Transformar endereços, redes e terrenos em mapas que ajudam a decidir.',
    skills: [
      { name: 'QGIS', what: 'O programa em que monto e analiso os mapas.', projects: ['plugins-qgis', 'seeplace'] },
      { name: 'Plugins Python', what: 'Ferramentas que eu mesmo crio para dentro do QGIS.', projects: ['plugins-qgis'] },
      { name: 'Análise Geoespacial', what: 'Cruzar informações pelo lugar onde elas acontecem.' },
      { name: 'Lizmap', what: 'Publica o mapa na internet, para qualquer pessoa abrir no navegador.' },
      { name: 'QFieldCloud', what: 'Leva o mapa no celular da equipe de campo e traz de volta o que foi anotado.' },
      { name: 'GeoPandas', what: 'Trata tabelas e mapas grandes com poucas linhas de Python.' },
    ],
  },
  {
    id: 'power', title: 'Apps e automação Microsoft', short: 'Apps Microsoft', color: '#DB2777',
    what: 'Trocar planilha e papel por aplicativos e tarefas que andam sozinhas.',
    skills: [
      { name: 'Power Apps', what: 'Cria aplicativos de trabalho que rodam no computador e no celular.', projects: ['dstop', 'stoke', 'tratagua'] },
      { name: 'Power Automate', what: 'Faz sozinho o que era manual: avisos, prazos e aprovações.', projects: ['dstop', 'stoke', 'tratagua'] },
      { name: 'Power BI', what: 'Transforma tabelas em painéis que qualquer pessoa entende.', projects: ['dstopbi', 'stoke'] },
      { name: 'Dataverse', what: 'O lugar onde os aplicativos da Microsoft guardam os dados.' },
      { name: 'Fluxos de Processo', what: 'Desenhar o passo a passo do trabalho antes de automatizar.' },
    ],
  },
  {
    id: 'tools', title: 'Ferramentas e servidores', short: 'Ferramentas', color: '#EA580C',
    what: 'O que coloca um sistema no ar e o mantém funcionando.',
    skills: [
      { name: 'Figma', what: 'Onde desenho as telas antes de programar.' },
      { name: 'Git', what: 'Guarda cada versão do código, para nunca perder o que funcionava.' },
      { name: 'VS Code', what: 'O editor em que escrevo código.' },
      { name: 'Ubuntu Server', what: 'O sistema dos computadores que deixam os programas no ar.' },
      { name: 'Docker', what: 'Empacota o sistema para rodar igual em qualquer máquina.' },
      { name: 'Nginx', what: 'Recebe quem acessa o site e leva cada pedido ao lugar certo.' },
      { name: 'Cloudflare', what: 'Protege o site e o deixa mais rápido para quem está longe.' },
    ],
  },
]

export const qualities = ['Proativo', 'Comunicativo', 'Empenhado', 'Resolutivo', 'Analítico', 'Organizado']
